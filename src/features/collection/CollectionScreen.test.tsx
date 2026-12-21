/**
 * ADR-0044 from the screen: the tracker follows the viewer's avatar, shows what the chain says
 * and what the user claimed, keeps a disagreement on screen, and carries on when the chain cannot
 * be read.
 *
 * Over a real `better-sqlite3` database and the real collection repository, with the chain
 * replaced by a source the test controls. jest-expo runs at fontScale 2, so every render here is
 * also a 200 % font-scale render.
 */

import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
} from '@testing-library/react-native';
import type { ReactNode } from 'react';
import type * as ReactNative from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { SAMPLE_SHEET_CSV, parseCollectionSheet } from '@/core/collection';
import {
  err,
  ok,
  type AvatarSource,
  type BalanceSource,
  type AvatarInventory,
  type CollectionSource,
  type InventorySource,
  type MarketListing,
  type ScanOptions,
  type TransactionSource,
  type UnlockedCollections,
} from '@/core/common';
import { parsePurchaseLog } from '@/core/common/purchaseLog';
import {
  ArenaDataProvider,
  createCollectionRepository,
  createSheetLibrary,
  type KeystoreStore,
  type MarketLibrary,
  type PurchaseStore,
  type RosterRepository,
  type SheetLibrary,
} from '@/core/data';
import type { PlayerDraft } from '@/core/model';
import {
  TEST_AGENT_ADDRESS,
  createFakeTransactionSource,
  createStubLiveData,
  createTestDatabase,
  createTestRepository,
  writeTestKeystore,
  type FakeTransactionNode,
  type TestDatabase,
} from '@/core/testing';

import { purchaseStrings } from '@/core/purchase';

import { CollectionScreen } from './CollectionScreen';
import { useCollection } from './useCollection';
import { collectionStrings as words } from './strings';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));

const SHEET = parseCollectionSheet(SAMPLE_SHEET_CSV);
const OWNED_SWORD = {
  itemId: 10110000,
  level: 0,
  hasSkill: true,
  exp: 0,
  tradableId: 'sword',
  equipped: false,
};
const AVATAR = {
  planet: 'heimdall',
  address: '0x1023d8f22c6f5a8701e56a95e18fb2dbe436b41f',
} as const;
const NOW = Date.now();

const METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 24, left: 0, right: 0, bottom: 16 },
};

const draft = (name: string): PlayerDraft => ({
  name,
  level: 400,
  gameCode: '',
  combatPower: 900,
  score: 10,
  hp: 9,
  atk: 1,
  def: 2,
  critPercent: 3,
  hit: 4,
  spd: 5,
});

const unlocked = (ids: number[]): UnlockedCollections => ({
  ids: new Set(ids),
  source: 'mimir',
  blockIndex: 100,
});

// The module react-native's getter reads: spying on the index export does not reach components.
const atOneX = () =>
  jest
    .spyOn(
      jest.requireActual<{ default: typeof ReactNative.useWindowDimensions }>(
        'react-native/Libraries/Utilities/useWindowDimensions',
      ),
      'default',
    )
    .mockReturnValue({ width: 360, height: 740, scale: 3, fontScale: 1 });

describe('CollectionScreen', () => {
  let handle: TestDatabase;
  let repository: RosterRepository;
  let answer: Awaited<ReturnType<CollectionSource['readUnlocked']>>;
  let readUnlocked: jest.Mock;

  let sheets: SheetLibrary | undefined;
  let market: MarketLibrary | undefined;
  let avatarSource: AvatarSource | undefined;
  let balance: BalanceSource | undefined;
  let keystoreText: string | null;
  let purchaseLimit: number | null;
  let purchaseLog: string | null;
  let purchaseMode: string | null;
  let transactions: TransactionSource | undefined;
  let inventory: InventorySource | undefined;
  const keystore: KeystoreStore = {
    get: () => keystoreText,
    set: (json) => {
      keystoreText = json;
    },
    clear: () => {
      keystoreText = null;
    },
  };
  const purchases: PurchaseStore = {
    getLimit: () => purchaseLimit,
    setLimit: (ncg) => {
      purchaseLimit = ncg;
    },
    getBatchLimit: () => null,
    setBatchLimit: () => {},
    getLog: () => purchaseLog,
    setLog: (json) => {
      purchaseLog = json;
    },
    getMode: () => purchaseMode,
    setMode: (next) => {
      purchaseMode = next;
    },
  };

  const wrapper = () => {
    readUnlocked = jest.fn(() => Promise.resolve(answer));
    const collections = createCollectionRepository({
      db: handle.db,
      source: { name: 'test', readUnlocked },
      now: () => NOW,
    });
    return function Harness({ children }: { children: ReactNode }) {
      return (
        <SafeAreaProvider initialMetrics={METRICS}>
          <ArenaDataProvider
            value={{
              repository,
              useLiveData: createStubLiveData(),
              collections,
              sheets,
              market,
              avatarSource,
              balance,
              keystore,
              purchases,
              transactions,
              inventory,
            }}
          >
            {children}
          </ArenaDataProvider>
        </SafeAreaProvider>
      );
    };
  };

  const mount = async (props: { sampleData?: boolean } = {}) => {
    await render(<CollectionScreen sheet={SHEET} {...props} />, { wrapper: wrapper() });
    // The first read starts on mount; let it land.
    await act(async () => {});
  };

  const makeViewerWithAvatar = (): void => {
    const me = repository.createPlayer(draft('Xyrerris'));
    if (!me.ok) throw new Error('fixture: the player was refused');
    expect(repository.setViewerId(me.value.id).ok).toBe(true);
    expect(repository.setViewerAvatar(AVATAR).ok).toBe(true);
  };

  const press = async (testID: string): Promise<void> => {
    await act(async () => {
      fireEvent.press(screen.getByTestId(testID));
    });
  };
  const listedIds = (): number[] =>
    screen
      .queryAllByTestId(/^collection-row-\d+$/)
      .map((node) => Number(String(node.props.testID).replace('collection-row-', '')));
  const text = (testID: string): unknown => screen.getByTestId(testID).props.children;

  beforeEach(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    handle = createTestDatabase();
    repository = createTestRepository(handle.db).repository;
    answer = ok(unlocked([1]));
    keystoreText = null;
    purchaseLimit = null;
    purchaseLog = null;
    purchaseMode = null;
    transactions = undefined;
    inventory = undefined;
    mockPush.mockClear();
  });

  afterEach(async () => {
    await cleanup();
    handle.close();
  });

  it('asks for an avatar while there is none, and reads nothing', async () => {
    await mount();

    expect(screen.getByTestId('collection-no-avatar')).toBeTruthy();
    expect(readUnlocked).not.toHaveBeenCalled();

    await press('collection-open-viewer');
    expect(mockPush).toHaveBeenCalledWith('/you/avatar');

    await press('collection-you');
    expect(mockPush).toHaveBeenCalledWith('/you');
  });

  it('offers no market button when the sheet comes without names to say what is equipment', async () => {
    makeViewerWithAvatar();
    await mount();

    expect(listedIds()).toContain(2);
    expect(screen.queryByTestId('collection-market-2')).toBeNull();
  });

  it('says when the sheet is placeholder data', async () => {
    makeViewerWithAvatar();
    await mount({ sampleData: true });

    expect(text('collection-sample-note')).toBe(words.sampleNote);
  });

  it('reads the chain on opening and shows the progress and how old the read is', async () => {
    makeViewerWithAvatar();
    await mount();

    expect(readUnlocked).toHaveBeenCalledWith(AVATAR);
    expect(text('collection-progress')).toBe('1 of 6 unlocked');
    expect(text('collection-read-label')).toBe('Updated just now');
  });

  it('lists the open collections, the ones that need the fewest items first', async () => {
    makeViewerWithAvatar();
    await mount();

    // 1 is unlocked and filtered out of OPEN; the single-item ones come before 3.
    expect(listedIds()).toEqual([2, 4, 5, 6, 3]);
  });

  it('filters, and says so when a filter matches nothing', async () => {
    makeViewerWithAvatar();
    await mount();

    // The filters start folded, with a line saying what narrows the list.
    expect(screen.queryByTestId('collection-filter-UNLOCKED')).toBeNull();
    expect(text('collection-filters-summary')).toBe('Open');

    await press('collection-filters-toggle');
    await press('collection-filter-UNLOCKED');
    expect(listedIds()).toEqual([1]);
    expect(text('collection-filters-summary')).toBe('Unlocked');

    await press('collection-filter-DISPUTED');
    expect(listedIds()).toEqual([]);
    expect(screen.getByTestId('collection-empty')).toBeTruthy();
  });

  it('keeps the filter panel as it was across a change of view', async () => {
    makeViewerWithAvatar();
    await mount();
    await press('collection-filters-toggle');
    await press('collection-section-stats');

    await act(async () => {
      fireEvent.press(screen.getByText(words.viewItems));
    });
    await act(async () => {
      fireEvent.press(screen.getByText(words.viewCollections));
    });

    // The panel is part of each view's list header; what is unfolded belongs to the screen.
    expect(screen.getByTestId('collection-stat-ATK')).toBeTruthy();
  });

  it('filters by the stats a collection rewards, all of them at once', async () => {
    makeViewerWithAvatar();
    await mount();

    await press('collection-filters-toggle');
    await press('collection-section-stats');
    await press('collection-stat-ATK');
    expect(listedIds()).toEqual([2, 3]);
    expect(text('collection-filters-summary')).toBe('Open · ATK');

    // 1 gives ATK and DEF but is unlocked, so the open list holds nothing with both.
    await press('collection-stat-DEF');
    expect(listedIds()).toEqual([]);
    expect(screen.getByTestId('collection-empty')).toBeTruthy();

    await press('collection-stat-DEF');
    expect(listedIds()).toEqual([2, 3]);
    expect(screen.getByTestId('collection-stat-ATK').props.accessibilityState).toMatchObject({
      selected: true,
    });
  });

  it('narrows the items view to the collections that reward the stat', async () => {
    makeViewerWithAvatar();
    await mount();
    await act(async () => {
      fireEvent.press(screen.getByText(words.viewItems));
    });

    await press('collection-filters-toggle');
    await press('collection-section-stats');
    await press('collection-stat-SPD');

    // Only collection 5 rewards SPD, so only its item is still to find.
    expect(screen.getByText('40100001 · helps 1 collection')).toBeTruthy();
    expect(screen.queryByText('10110000 · helps 2 collections')).toBeNull();
  });

  it('moves the sort chip when another order is chosen', async () => {
    makeViewerWithAvatar();
    await mount();

    await press('collection-sort-SHEET');

    expect(screen.getByTestId('collection-sort-SHEET').props.accessibilityState).toMatchObject({
      selected: true,
    });
    expect(
      screen.getByTestId('collection-sort-FEWEST_ITEMS').props.accessibilityState,
    ).toMatchObject({ selected: false });
  });

  // The order itself is read off the view-model rather than the rendered tree: FlashList keeps a
  // cell per key and positions it by index, so the order of its children in a test renderer is
  // not the order on screen. `sortRows` and `filterRows` are covered in core/collection.
  it('hands the list over in the chosen order', async () => {
    makeViewerWithAvatar();
    const { result } = await renderHook(() => useCollection(SHEET), { wrapper: wrapper() });
    await act(async () => {});
    const ids = () => result.current.rows.map((row) => row.collectionId);

    expect(ids()).toEqual([2, 4, 5, 6, 3]);

    await act(async () => result.current.onSort('SHEET'));
    expect(ids()).toEqual([2, 3, 4, 5, 6]);

    await act(async () => result.current.onFilter('ALL'));
    expect(ids()).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('keeps a mark the chain contradicts on screen, until the user drops it', async () => {
    makeViewerWithAvatar();
    await mount();

    await press('collection-action-2');

    expect(text('collection-status-2')).toBe(words.statusDisputed);
    // Dropping it is the one thing the user can do, and it puts the collection back.
    await press('collection-action-2');
    expect(text('collection-status-2')).toBe(words.statusMissing);
  });

  it('owns up to unlocked collections the list does not include', async () => {
    makeViewerWithAvatar();
    answer = ok(unlocked([1, 999]));
    await mount();

    expect(String(text('collection-unknown-note'))).toContain('1 unlocked collection that');
    // They do not inflate the sheet's own count.
    expect(text('collection-progress')).toBe('1 of 6 unlocked');
  });

  it('keeps the list when the chain cannot be reached, then recovers on retry', async () => {
    makeViewerWithAvatar();
    answer = err({ reason: 'OFFLINE', message: 'down' });
    await mount();

    expect(text('collection-refresh-error')).toBe(words.failedOffline);
    // Nothing was ever read, so nothing is unlocked and every collection is still listed.
    expect(listedIds()).toEqual([2, 4, 5, 6, 3, 1]);
    expect(text('collection-read-label')).toBe(words.neverRead);

    answer = ok(unlocked([1]));
    await press('collection-retry');

    expect(screen.queryByTestId('collection-refresh-error')).toBeNull();
    expect(text('collection-progress')).toBe('1 of 6 unlocked');
  });

  it('says so when the chain has nothing for this avatar', async () => {
    makeViewerWithAvatar();
    answer = ok(null);
    await mount();

    expect(text('collection-no-state')).toBe(words.noState);
    expect(text('collection-progress')).toBe('0 of 6 unlocked');
  });

  it('shows the items still to find, with how many collections each helps', async () => {
    makeViewerWithAvatar();
    await mount();

    await act(async () => {
      fireEvent.press(screen.getByText(words.viewItems));
    });

    // Collection 1 is unlocked, so the shared weapon now serves two collections, not three.
    expect(screen.getByText('10110000 · helps 2 collections')).toBeTruthy();
    expect(screen.queryByTestId('collection-list')).toBeNull();
  });

  describe('what the avatar already owns', () => {
    const bag = (overrides: Partial<AvatarInventory> = {}): InventorySource => ({
      name: 'test',
      readInventory: jest.fn(() =>
        Promise.resolve(
          ok({
            equipment: [OWNED_SWORD],
            stackable: new Map<number, number>(),
            source: 'node',
            readAt: NOW,
            ...overrides,
          }),
        ),
      ),
    });

    it('marks the pieces already in the bag and sums them up per collection', async () => {
      makeViewerWithAvatar();
      inventory = bag();
      await mount();

      // Collection 2 asks for the one weapon the bag holds; collection 3 asks for it and a belt.
      expect(text('collection-owned-summary-2')).toBe(words.ownedSummary(1, 1));
      expect(text('collection-owned-summary-3')).toBe(words.ownedSummary(1, 2));
      expect(text('collection-owned-2-10110000-0')).toBe(words.ownedTag);
      expect(screen.getByTestId('collection-inventory-note')).toBeTruthy();
      expect(inventory.readInventory).toHaveBeenCalledWith(AVATAR);
    });

    it('marks what is still to find when the bag has none of it', async () => {
      makeViewerWithAvatar();
      inventory = bag({ equipment: [] });
      await mount();

      expect(text('collection-owned-summary-2')).toBe(words.ownedSummary(0, 1));
      expect(text('collection-owned-2-10110000-0')).toBe(words.missingTag);
    });

    it('marks nothing, and says why, when the inventory cannot be read', async () => {
      makeViewerWithAvatar();
      inventory = {
        name: 'test',
        readInventory: jest.fn(() => Promise.resolve(err({ reason: 'OFFLINE', message: 'down' }))),
      };
      await mount();

      expect(text('collection-inventory-note')).toBe(words.inventoryFailedOffline);
      expect(screen.queryByTestId('collection-owned-summary-2')).toBeNull();
      // The collections themselves are untouched by the failure.
      expect(listedIds()).toEqual([2, 4, 5, 6, 3]);
    });

    it('shows no ownership at all when no inventory source is wired', async () => {
      makeViewerWithAvatar();
      await mount();

      expect(screen.queryByTestId('collection-inventory-note')).toBeNull();
      expect(screen.queryByTestId('collection-owned-summary-2')).toBeNull();
    });
  });

  describe('without a sheet prop (the real route)', () => {
    const EQUIPMENT_CSV = [
      'id,_name,item_sub_type,grade,elemental_type',
      '10110000,Long Sword,Weapon,1,Normal',
      '10310000,Plate Armor,Armor,1,Fire',
    ].join('\r\n');
    // The costume sheet carries lib9c's column-describing rows, which are not items.
    const ITEM_HEADER = 'id,_name,item_sub_type,grade,elemental_type';
    const COSTUME_CSV = [ITEM_HEADER, '_item_sub_type,FullCostume|Title,,,'].join('\r\n');
    const MATERIAL_CSV = [ITEM_HEADER, '600201,Mithril Dust,EquipmentMaterial,1,Normal'].join(
      '\r\n',
    );
    const GAME_SHEETS = {
      collectionCsv: SAMPLE_SHEET_CSV,
      equipmentCsv: EQUIPMENT_CSV,
      costumeCsv: COSTUME_CSV,
      materialCsv: MATERIAL_CSV,
      consumableCsv: ITEM_HEADER,
      source: 'test',
    };

    const mountGated = async (read: jest.Mock): Promise<void> => {
      sheets = createSheetLibrary({ source: { name: 'test', read } });
      await render(<CollectionScreen />, { wrapper: wrapper() });
      await act(async () => {});
    };

    afterEach(() => {
      sheets = undefined;
      market = undefined;
    });

    const sellerAddress = 'ebb88102b3C561168aF72f71fdB9eA1469FDAA63';
    const listing = (n: number, overrides: Partial<MarketListing> = {}): MarketListing => ({
      productId: `00000000-0000-0000-0000-${String(n).padStart(12, '0')}`,
      itemId: 10110000,
      itemSubType: 6,
      level: 0,
      grade: 1,
      elementalType: 0,
      combatPoint: 1000,
      price: n,
      quantity: 1,
      unitPrice: n,
      hasSkill: true,
      sellerAvatarAddress: sellerAddress,
      sellerAgentAddress: sellerAddress,
      tradableId: '00000000-0000-0000-0000-0000000000aa',
      legacy: false,
      registeredBlockIndex: 1,
      ...overrides,
    });
    const scanned = (listings: MarketListing[]) => ok({ listings, readAt: NOW });
    /** A market that answers per item id, and says how far it got while it did. */
    const fakeMarket = (
      answer: (itemId: number) => ReturnType<typeof scanned> | ReturnType<typeof err>,
    ) => {
      const scan = jest.fn(
        (_planet: string, _route: number, itemId: number, options?: ScanOptions) => {
          options?.onProgress?.(3);
          return Promise.resolve(answer(itemId));
        },
      );
      return { library: { scan } as unknown as MarketLibrary, scan };
    };
    // Long Sword (10110000) +0 with a skill: two of these four are what collection 2 asks for.
    const SWORDS = [
      listing(5),
      listing(3),
      listing(1, { hasSkill: false }),
      listing(2, { level: 2 }),
    ];

    it('opens the cheapest matching listings of a collection, and closes again', async () => {
      makeViewerWithAvatar();
      const fake = fakeMarket(() => scanned(SWORDS));
      market = fake.library;
      await mountGated(jest.fn(() => Promise.resolve(ok(GAME_SHEETS))));

      await press('collection-market-2');

      expect(fake.scan).toHaveBeenCalledWith('heimdall', 6, 10110000, expect.anything());
      expect(text('market-summary')).toBe('2 listings · from 3 NCG');
      expect(
        screen.getByTestId('market-listing-00000000-0000-0000-0000-000000000003'),
      ).toBeTruthy();
      expect(screen.getByText('3 NCG')).toBeTruthy();
      expect(screen.getByText('5 NCG')).toBeTruthy();
      // The cheaper piece without a skill, and the one at another level, are not this requirement.
      expect(screen.queryByText('1 NCG')).toBeNull();
      expect(screen.queryByText('2 NCG')).toBeNull();
      expect(text('market-freshness')).toContain('Asking prices, not what was paid');

      await press('market-close');
      expect(screen.queryByTestId('market-sheet')).toBeNull();
    });

    it('lets a collection of several pieces choose which one to look for, with a count on each', async () => {
      makeViewerWithAvatar();
      // Collection 3 asks for the Long Sword and the Plate Armor; only the sword is on sale.
      const fake = fakeMarket((itemId) => scanned(itemId === 10110000 ? SWORDS : []));
      market = fake.library;
      await mountGated(jest.fn(() => Promise.resolve(ok(GAME_SHEETS))));

      await press('collection-market-3');

      expect(screen.getByText('Long Sword +0 · Normal · with skill · 2')).toBeTruthy();
      expect(screen.getByText('Plate Armor +0 · Fire · with skill · 0')).toBeTruthy();
      expect(text('market-summary')).toBe('2 listings · from 3 NCG');

      await press('market-piece-1');
      expect(text('market-empty')).toBe(words.marketNothing);
    });

    it('says the market could not be read, and reads it again when asked', async () => {
      makeViewerWithAvatar();
      const answers = [err({ reason: 'OFFLINE' as const, message: 'down' }), scanned(SWORDS)];
      const fake = fakeMarket(() => answers.shift() ?? scanned([]));
      market = fake.library;
      await mountGated(jest.fn(() => Promise.resolve(ok(GAME_SHEETS))));

      await press('collection-market-2');
      expect(text('market-error')).toBe(words.marketFailedOffline);

      await press('market-retry');
      expect(text('market-summary')).toBe('2 listings · from 3 NCG');
      expect(fake.scan).toHaveBeenCalledTimes(2);
    });

    describe('the offers view', () => {
      const openOffers = async (): Promise<void> => {
        await act(async () => {
          fireEvent.press(screen.getByText(words.viewOffers));
        });
      };
      // Collections 2 and 3 both ask for the Long Sword +0 with a skill, so two are missing; the
      // Plate Armor is asked for once. Collections 4-6 ask for items the sheets do not name.
      const SWORD_KEY = '10110000|0|true';
      const SWORD_ROW = `offer-row-${SWORD_KEY}`;

      it('reads nothing until asked, then lists the cheapest way to get what is missing', async () => {
        makeViewerWithAvatar();
        const fake = fakeMarket((itemId) => scanned(itemId === 10110000 ? SWORDS : []));
        market = fake.library;
        await mountGated(jest.fn(() => Promise.resolve(ok(GAME_SHEETS))));

        await openOffers();
        expect(fake.scan).not.toHaveBeenCalled();
        expect(text('offers-intro')).toBe(words.offersIntro(2, 5));
        expect(text('offers-unsearchable')).toBe(words.offersUnsearchable(2));

        await press('offers-find');
        await act(async () => {});

        expect(fake.scan).toHaveBeenCalledWith('heimdall', 6, 10110000, expect.anything());
        expect(fake.scan).toHaveBeenCalledWith('heimdall', 7, 10310000, expect.anything());
        // Two swords are needed and two are on sale, at 3 and 5: the offer is both, 8 NCG in all.
        expect(text(`offer-price-${SWORD_KEY}`)).toBe('8 NCG');
        expect(screen.getByText('Long Sword +0 · Normal · needs 2')).toBeTruthy();
        // The armor has nothing on sale: no offer, and the line says so.
        expect(screen.queryByText(/Plate Armor/)).toBeNull();
        expect(screen.getByTestId('offers-toast')).toBeTruthy();
        expect(screen.getByText(words.offersDone(1, 1))).toBeTruthy();
        expect(screen.queryByTestId('offers-status')).toBeNull();
      });

      it('shows a progress bar while the market is read, and takes it away at the end', async () => {
        makeViewerWithAvatar();
        // A scan that never answers keeps the read running.
        const scan = jest.fn(() => new Promise<never>(() => {}));
        market = { scan } as unknown as MarketLibrary;
        await mountGated(jest.fn(() => Promise.resolve(ok(GAME_SHEETS))));
        await openOffers();
        expect(screen.queryByTestId('offers-progress')).toBeNull();

        await press('offers-find');
        const bar = screen.getByTestId('offers-progress');
        expect(bar.props.accessibilityValue).toMatchObject({ now: 0 });
        expect(bar.props.accessibilityLabel).toBe(words.offersProgressA11y(0, 2));

        await press('offers-stop');
        expect(screen.queryByTestId('offers-progress')).toBeNull();
      });

      // Collection 5 alone rewards SPD, and the sheets do not name its item: another set of pieces.
      it('takes a change of filter after a read, and has the offers again when it is undone', async () => {
        makeViewerWithAvatar();
        market = fakeMarket((itemId) => scanned(itemId === 10110000 ? SWORDS : [])).library;
        await mountGated(jest.fn(() => Promise.resolve(ok(GAME_SHEETS))));
        await openOffers();
        await press('offers-find');
        await act(async () => {});

        await press('collection-filters-toggle');
        await press('collection-section-stats');
        await press('collection-stat-SPD');
        expect(screen.queryByTestId(SWORD_ROW)).toBeNull();

        await press('collection-stat-SPD');
        expect(screen.getByTestId(SWORD_ROW)).toBeTruthy();
      });

      it('ends a read that a change of filter interrupts', async () => {
        makeViewerWithAvatar();
        const scan = jest.fn(() => new Promise<never>(() => {}));
        market = { scan } as unknown as MarketLibrary;
        await mountGated(jest.fn(() => Promise.resolve(ok(GAME_SHEETS))));
        await openOffers();
        await press('offers-find');

        await press('collection-filters-toggle');
        await press('collection-section-stats');
        await press('collection-stat-SPD');
        await press('collection-stat-SPD');

        expect(screen.queryByTestId('offers-stop')).toBeNull();
        expect(screen.queryByTestId('offers-progress')).toBeNull();
        expect(screen.getByTestId('offers-find')).toBeTruthy();
      });

      it('offers a sort by saving and a filter to what is under the standard price', async () => {
        makeViewerWithAvatar();
        market = fakeMarket((itemId) => scanned(itemId === 10110000 ? SWORDS : [])).library;
        await mountGated(jest.fn(() => Promise.resolve(ok(GAME_SHEETS))));
        await openOffers();
        await press('offers-find');
        await act(async () => {});

        expect(screen.getByTestId('offers-sort-saving')).toBeTruthy();
        await press('offers-sort-saving');
        expect(screen.getByTestId(SWORD_ROW)).toBeTruthy();

        // These sheets carry no upgrade costs, so no offer has a verdict: none is under the standard.
        await press('offers-under-standard');
        expect(screen.queryByTestId(SWORD_ROW)).toBeNull();
        expect(text('offers-under-standard-none')).toBe(words.offersUnderStandardNone);

        await press('offers-under-standard');
        expect(screen.getByTestId(SWORD_ROW)).toBeTruthy();
        expect(screen.queryByTestId('offers-under-standard-none')).toBeNull();
      });

      it('opens the lots of an offer one at a time, each on its own purchase card', async () => {
        makeViewerWithAvatar();
        market = fakeMarket((itemId) => scanned(itemId === 10110000 ? SWORDS : [])).library;
        await mountGated(jest.fn(() => Promise.resolve(ok(GAME_SHEETS))));
        await openOffers();
        await press('offers-find');
        await act(async () => {});

        await press(SWORD_ROW);
        expect(text('offer-picks-title')).toBe(words.offersPicksTitle);

        await press('offer-pick-00000000-0000-0000-0000-000000000003');
        await act(async () => {});
        expect(text('purchase-price')).toBe('3 NCG');

        await press('purchase-back');
        expect(screen.getByTestId('offer-picks-title')).toBeTruthy();
        await press('offer-close');
        expect(screen.queryByTestId('offer-sheet')).toBeNull();
      });

      it('says what failed and reads only that again', async () => {
        makeViewerWithAvatar();
        const swordAnswers = [
          err({ reason: 'OFFLINE' as const, message: 'down' }),
          scanned(SWORDS),
        ];
        const fake = fakeMarket((itemId) =>
          itemId === 10110000 ? (swordAnswers.shift() ?? scanned(SWORDS)) : scanned([]),
        );
        market = fake.library;
        await mountGated(jest.fn(() => Promise.resolve(ok(GAME_SHEETS))));
        await openOffers();
        await press('offers-find');
        await act(async () => {});

        expect(text('offers-failed')).toBe(words.offersFailed(1));
        expect(screen.queryByTestId(SWORD_ROW)).toBeNull();
        expect(fake.scan).toHaveBeenCalledTimes(2);

        await press('offers-retry-failed');
        await act(async () => {});

        // Only the sword was read again; the armor's answer was kept.
        expect(fake.scan).toHaveBeenCalledTimes(3);
        expect(screen.getByTestId(SWORD_ROW)).toBeTruthy();
        expect(screen.queryByTestId('offers-failed')).toBeNull();
      });

      describe('selecting offers for a total', () => {
        const SELECT = `offer-select-${SWORD_KEY}`;
        const withAccount = (held: number): void => {
          avatarSource = {
            name: 'test',
            readAvatar: jest.fn(() =>
              Promise.resolve(
                ok({ name: 'Xyrerris', level: 400, agentAddress: `0x${TEST_AGENT_ADDRESS}` }),
              ),
            ),
          };
          balance = { name: 'test', readNcg: jest.fn(() => Promise.resolve(ok(held))) };
        };
        const found = async (): Promise<void> => {
          makeViewerWithAvatar();
          market = fakeMarket((itemId) => scanned(itemId === 10110000 ? SWORDS : [])).library;
          await mountGated(jest.fn(() => Promise.resolve(ok(GAME_SHEETS))));
          await openOffers();
          await press('offers-find');
          await act(async () => {});
        };
        afterEach(() => {
          avatarSource = undefined;
          balance = undefined;
        });

        it('shows no total until something is selected', async () => {
          withAccount(10);
          await found();
          expect(screen.queryByTestId('offers-bar')).toBeNull();
          expect(balance?.readNcg).not.toHaveBeenCalled();
        });

        it('adds up the selection and says what the account would be left with', async () => {
          withAccount(10);
          await found();

          await press(SELECT);
          await act(async () => {});

          expect(text('offers-bar-title')).toBe(words.offersBarTitle(1, '8'));
          // At 2x the bar is the title and its two actions; the rest is in the batch sheet.
          expect(screen.queryByTestId('offers-bar-balance')).toBeNull();
          expect(screen.queryByTestId('offers-bar-note')).toBeNull();
          expect(screen.getByTestId(SELECT).props.accessibilityState).toMatchObject({
            selected: true,
          });

          await press('offers-buy');

          expect(text('offers-bar-units')).toBe(words.offersBarUnits('2'));
          expect(text('offers-bar-note')).toBe(words.offersBarNote);
          expect(text('offers-bar-balance')).toBe('You hold 10 NCG');
          expect(text('offers-bar-after')).toBe('Would leave 2 NCG');
        });

        it('keeps every line in the bar at 1x, and does not repeat them in the sheet', async () => {
          const window = atOneX();
          withAccount(10);
          await found();
          await press(SELECT);
          await act(async () => {});

          expect(text('offers-bar-balance')).toBe('You hold 10 NCG');
          expect(text('offers-bar-note')).toBe(words.offersBarNote);

          await press('offers-buy');

          // One of each: the bar's, and none from the sheet over it.
          expect(screen.getAllByTestId('offers-bar-balance')).toHaveLength(1);
          expect(screen.getAllByTestId('offers-bar-note')).toHaveLength(1);
          window.mockRestore();
        });

        it('says how much is short when the account cannot pay it, and clears on request', async () => {
          withAccount(5);
          await found();
          await press(SELECT);
          await act(async () => {});

          await press('offers-buy');
          expect(text('offers-bar-after')).toBe('3 NCG short of the price');
          await press('batch-close');

          await press('offers-clear');
          expect(screen.queryByTestId('offers-bar')).toBeNull();
          await press(SELECT);
          await press(SELECT);
          expect(screen.queryByTestId('offers-bar')).toBeNull();
        });

        it('opens the batch for the selection, listing each lot to be bought, and closes again', async () => {
          withAccount(10);
          await found();
          await press(SELECT);
          await act(async () => {});

          await press('offers-buy');

          // The sword offer needs two and is two lots, 3 and 5: two purchases, 8 NCG in all.
          expect(text('batch-total')).toBe(purchaseStrings.batchTotalLine(2, '8'));
          expect(
            screen.getByTestId('batch-line-00000000-0000-0000-0000-000000000003'),
          ).toBeTruthy();
          expect(
            screen.getByTestId('batch-line-00000000-0000-0000-0000-000000000005'),
          ).toBeTruthy();
          // Nothing was bought by opening it, and the build can only try.
          expect(text('batch-mode-note')).toContain('nothing is sent');

          await press('batch-close');
          expect(screen.queryByTestId('batch-sheet')).toBeNull();
          expect(screen.getByTestId('offers-bar')).toBeTruthy();
        });

        it('does not call an unreadable balance short', async () => {
          avatarSource = undefined;
          await found();
          await press(SELECT);
          await act(async () => {});
          await press('offers-buy');

          expect(text('offers-bar-balance')).toBe(words.purchaseBalanceNoAvatar);
          expect(screen.queryByTestId('offers-bar-after')).toBeNull();
        });
      });

      it('leaves out a piece the bag already holds', async () => {
        makeViewerWithAvatar();
        inventory = {
          name: 'test',
          readInventory: jest.fn(() =>
            Promise.resolve(
              ok({
                equipment: [OWNED_SWORD, OWNED_SWORD],
                stackable: new Map<number, number>(),
                source: 'node',
                readAt: NOW,
              }),
            ),
          ),
        };
        const fake = fakeMarket(() => scanned(SWORDS));
        market = fake.library;
        await mountGated(jest.fn(() => Promise.resolve(ok(GAME_SHEETS))));
        await openOffers();
        await press('offers-find');
        await act(async () => {});

        expect(fake.scan).not.toHaveBeenCalledWith('heimdall', 6, 10110000, expect.anything());
        expect(fake.scan).toHaveBeenCalledWith('heimdall', 7, 10310000, expect.anything());
      });
    });

    it('filters by category, any of the selected, with the equipment types under Equipment', async () => {
      makeViewerWithAvatar();
      const sheetsWithAll = {
        ...GAME_SHEETS,
        equipmentCsv: `${EQUIPMENT_CSV}\r\n10750000,Old Grimoire,Grimoire,1,Normal`,
        costumeCsv: [ITEM_HEADER, '40100001,Black Dress,FullCostume,2,Normal'].join('\r\n'),
      };
      await mountGated(jest.fn(() => Promise.resolve(ok(sheetsWithAll))));
      await press('collection-filters-toggle');
      await press('collection-section-category');

      await press('collection-category-COSTUME');
      expect([...listedIds()].sort()).toEqual([5, 6]);

      // Another category widens the list rather than narrowing it.
      await press('collection-category-GRIMOIRE');
      expect([...listedIds()].sort()).toEqual([4, 5, 6]);
      expect(text('collection-filters-summary')).toBe('Open · Grimoire · Costume');

      await press('collection-category-COSTUME');
      await press('collection-category-GRIMOIRE');
      expect(screen.queryByTestId('collection-equipment-types')).toBeNull();

      // Equipment opens its types; Armor leaves the collection that asks for one (3).
      await press('collection-category-EQUIPMENT');
      expect([...listedIds()].sort()).toEqual([2, 3]);
      await press('collection-equipment-Armor');
      expect(listedIds()).toEqual([3]);
      expect(text('collection-filters-summary')).toBe('Open · Equipment (Armor)');

      // Reset puts everything back, and the line goes back to saying only the status.
      await press('collection-filters-reset');
      expect([...listedIds()].sort()).toEqual([2, 3, 4, 5, 6]);
      expect(text('collection-filters-summary')).toBe('Open');
      expect(screen.queryByTestId('collection-filters-reset')).toBeNull();
    });

    describe('the purchase card', () => {
      const AGENT = '0aa07AbEb5791302C14F9B1F633af96A4c05C7cB';
      const identity = { name: 'Xyrerris', level: 400, agentAddress: AGENT };
      const withAccount = (held: number | 'offline') => {
        avatarSource = {
          name: 'test',
          readAvatar: jest.fn(() => Promise.resolve(ok(identity))),
        };
        balance = {
          name: 'test',
          readNcg: jest.fn(() =>
            Promise.resolve(
              held === 'offline' ? err({ reason: 'OFFLINE' as const, message: 'down' }) : ok(held),
            ),
          ),
        };
      };
      afterEach(() => {
        avatarSource = undefined;
        balance = undefined;
      });
      const FIRST = 'market-listing-00000000-0000-0000-0000-000000000003';

      it('re-reads the listing, shows the price, the balance and what would be left, and buys nothing', async () => {
        makeViewerWithAvatar();
        withAccount(10);
        const fake = fakeMarket(() => scanned(SWORDS));
        market = fake.library;
        await mountGated(jest.fn(() => Promise.resolve(ok(GAME_SHEETS))));
        await press('collection-market-2');

        await press(FIRST);
        await act(async () => {});

        // The first scan filled the list; the card asks again, fresh.
        expect(fake.scan).toHaveBeenLastCalledWith(
          'heimdall',
          6,
          10110000,
          expect.objectContaining({ fresh: true }),
        );
        expect(text('purchase-price')).toBe('3 NCG');
        expect(text('purchase-balance')).toBe('You hold 10 NCG');
        expect(text('purchase-after')).toBe('Would leave 7 NCG');
        // The stale "not available yet" note is gone for good (owner, 2026-12-02).
        expect(screen.queryByTestId('purchase-not-built')).toBeNull();

        await press('purchase-back');
        expect(screen.queryByTestId('purchase-card')).toBeNull();
        expect(screen.getByTestId(FIRST)).toBeTruthy();
      });

      describe('trying to buy (a dry run)', () => {
        const PASSPHRASE = 'hunter2';
        let node: FakeTransactionNode;

        const open = async (
          options: { keystore?: boolean; limit?: number | null; agent?: string } = {},
        ): Promise<void> => {
          const { keystore: hasKeystore = true, limit = 100, agent = TEST_AGENT_ADDRESS } = options;
          makeViewerWithAvatar();
          withAccount(10);
          avatarSource = {
            name: 'test',
            readAvatar: jest.fn(() =>
              Promise.resolve(ok({ name: 'Xyrerris', level: 400, agentAddress: `0x${agent}` })),
            ),
          };
          node = createFakeTransactionSource();
          transactions = node;
          keystoreText = hasKeystore ? writeTestKeystore(PASSPHRASE) : null;
          purchaseLimit = limit;
          market = fakeMarket(() => scanned(SWORDS)).library;
          await mountGated(jest.fn(() => Promise.resolve(ok(GAME_SHEETS))));
          await press('collection-market-2');
          await press(FIRST);
          await act(async () => {});
        };
        const tryWith = async (passphrase: string): Promise<void> => {
          await act(async () => {
            fireEvent.changeText(screen.getByTestId('purchase-passphrase'), passphrase);
          });
          await press('purchase-try-button');
        };
        const records = () => parsePurchaseLog(purchaseLog).records;

        it('offers a passphrase and the button, and says nothing is ever sent from here', async () => {
          await open();

          expect(screen.getByTestId('purchase-passphrase').props.secureTextEntry).toBe(true);
          expect(screen.getByTestId('purchase-try-button')).toBeTruthy();
          expect(text('purchase-dry-note')).toContain('nothing is sent');
          expect(screen.queryByTestId('purchase-not-built')).toBeNull();
        });

        it('says to import a keystore first when there is none, and offers no button', async () => {
          await open({ keystore: false });

          expect(text('purchase-no-keystore')).toContain('Import your keystore');
          expect(screen.queryByTestId('purchase-try-button')).toBeNull();

          await press('purchase-open-you');
          expect(mockPush).toHaveBeenCalledWith('/you/wallet');
        });

        it('opens the keystore, checks the offer, signs, records it and sends nothing', async () => {
          await open();

          await tryWith(PASSPHRASE);
          await waitFor(() => expect(screen.getByTestId('purchase-attempt-done')).toBeTruthy());

          expect(String(text('purchase-attempt-done'))).toMatch(
            /^Checked and signed, nothing sent\. The transaction would have the id 0x[0-9a-f]{6}…[0-9a-f]{4}\.$/,
          );
          expect(node.calls).toEqual([
            'goldCurrency',
            'nextNonce',
            'unsignedTransaction',
            'attachSignature',
          ]);
          expect(records()).toHaveLength(1);
          expect(records()[0]).toMatchObject({
            productId: '00000000-0000-0000-0000-000000000003',
            planet: 'heimdall',
            price: 3,
            mode: 'dry-run',
            status: 'dry-run',
            note: 'signed, not sent',
          });
          // A finished dry run leaves no field and no button, as in the batch sheet, so no
          // passphrase stays on screen either.
          expect(screen.queryByTestId('purchase-passphrase')).toBeNull();
          expect(screen.queryByTestId('purchase-try-button')).toBeNull();
        });

        it('says a wrong passphrase is wrong, asks the node nothing and writes nothing', async () => {
          await open();

          await tryWith('nope');
          await waitFor(() => expect(screen.getByTestId('purchase-attempt-wrong')).toBeTruthy());

          expect(text('purchase-attempt-wrong')).toBe(
            'Wrong passphrase, or the keystore was changed.',
          );
          expect(node.calls).toEqual([]);
          expect(purchaseLog).toBeNull();
        });

        const nothingIsOffered = () => {
          expect(screen.queryByTestId('purchase-passphrase')).toBeNull();
          expect(screen.queryByTestId('purchase-try-button')).toBeNull();
          expect(screen.getByTestId('purchase-back')).toBeTruthy();
          expect(node.calls).toEqual([]);
          expect(purchaseLog).toBeNull();
        };

        it('says there is no limit, and asks for no passphrase', async () => {
          await open({ limit: null });

          expect(String(text('purchase-limit'))).toContain('Set a limit per purchase');
          nothingIsOffered();

          // It leads to where a limit is set, and the sheet closes behind it.
          await press('purchase-open-you');
          expect(mockPush).toHaveBeenCalledWith('/you/wallet');
        });

        it('says a price is above the limit before anything is typed', async () => {
          await open({ limit: 2 });

          expect(String(text('purchase-limit'))).toContain('more than your limit of 2 NCG');
          nothingIsOffered();
          // Raising a limit is not what a refusal over it invites.
          expect(screen.queryByTestId('purchase-open-you')).toBeNull();
        });

        it('offers a price equal to the limit', async () => {
          await open({ limit: 3 });

          expect(screen.queryByTestId('purchase-limit')).toBeNull();
          expect(screen.getByTestId('purchase-try-button')).toBeTruthy();
          // The item is named once, strongly; the price follows, with no sentence saying both again.
          expect(screen.getByTestId('purchase-name')).toBeTruthy();
          expect(screen.queryByTestId('purchase-sentence')).toBeNull();
        });

        it('opens a keystore of another account and then refuses it, saying so', async () => {
          await open({ agent: '1'.repeat(40) });

          await tryWith(PASSPHRASE);
          await waitFor(() => expect(screen.getByTestId('purchase-attempt-done')).toBeTruthy());

          expect(String(text('purchase-attempt-done'))).toContain(
            'This keystore is not the account of your avatar.',
          );
          expect(node.calls).toEqual([]);
          expect(purchaseLog).toBeNull();
        });
      });

      it('says how much is missing when the balance is not enough', async () => {
        makeViewerWithAvatar();
        withAccount(1);
        market = fakeMarket(() => scanned(SWORDS)).library;
        await mountGated(jest.fn(() => Promise.resolve(ok(GAME_SHEETS))));
        await press('collection-market-2');
        await press(FIRST);
        await act(async () => {});
        expect(text('purchase-after')).toBe('2 NCG short of the price');
      });

      it('says the balance is unknown, never zero, when the chain cannot be reached', async () => {
        makeViewerWithAvatar();
        withAccount('offline');
        market = fakeMarket(() => scanned(SWORDS)).library;
        await mountGated(jest.fn(() => Promise.resolve(ok(GAME_SHEETS))));
        await press('collection-market-2');
        await press(FIRST);
        await act(async () => {});

        expect(text('purchase-balance')).toBe(words.purchaseBalanceOffline);
        expect(screen.queryByTestId('purchase-after')).toBeNull();
        expect(text('purchase-price')).toBe('3 NCG');
      });

      it('says the offer is gone when the fresh read no longer has it', async () => {
        makeViewerWithAvatar();
        withAccount(10);
        let reads = 0;
        market = fakeMarket(() => {
          reads += 1;
          return scanned(reads === 1 ? SWORDS : []);
        }).library;
        await mountGated(jest.fn(() => Promise.resolve(ok(GAME_SHEETS))));
        await press('collection-market-2');

        await press(FIRST);
        await act(async () => {});

        expect(text('purchase-gone')).toBe(words.purchaseGone);
        expect(screen.queryByTestId('purchase-price')).toBeNull();
      });
    });

    it('searches a costume by its own route, and shows a lot by its unit price', async () => {
      makeViewerWithAvatar();
      // Collection 5 asks for one costume (the sample sheet marks it with a skill flag; the real
      // sheet leaves it FALSE for costumes, and the listing here follows the sample).
      const costume = (n: number, overrides: Partial<MarketListing> = {}) =>
        listing(n, { itemId: 40100001, itemSubType: 1, combatPoint: 1534169646, ...overrides });
      const fake = fakeMarket(() =>
        scanned([costume(7), costume(4, { price: 8, quantity: 2, unitPrice: 4 })]),
      );
      market = fake.library;
      const withCostume = {
        ...GAME_SHEETS,
        costumeCsv: [ITEM_HEADER, '40100001,Black Dress,FullCostume,2,Normal'].join('\r\n'),
      };
      await mountGated(jest.fn(() => Promise.resolve(ok(withCostume))));

      await press('collection-market-5');

      expect(fake.scan).toHaveBeenCalledWith('heimdall', 1, 40100001, expect.anything());
      expect(text('market-summary')).toBe('2 listings · from 4 NCG each');
      expect(screen.getByText('4 NCG each')).toBeTruthy();
      expect(screen.getByText('7 NCG')).toBeTruthy();
    });

    it('says a collection of pieces the market does not sell is not sold, and offers no button', async () => {
      makeViewerWithAvatar();
      market = fakeMarket(() => scanned([])).library;
      const withGrimoire = {
        ...GAME_SHEETS,
        equipmentCsv: `${EQUIPMENT_CSV}\r\n10750000,Old Grimoire,Grimoire,1,Normal`,
      };
      await mountGated(jest.fn(() => Promise.resolve(ok(withGrimoire))));

      // Collection 4 is the single Grimoire.
      expect(text('collection-market-note-4')).toBe(words.marketNotSold);
      expect(screen.queryByTestId('collection-market-4')).toBeNull();
    });

    it('loads the sheets, then lists the missing equipment by name, level, element and skill', async () => {
      makeViewerWithAvatar();
      const read = jest.fn(() => Promise.resolve(ok(GAME_SHEETS)));
      await mountGated(read);

      expect(read).toHaveBeenCalledWith('heimdall');
      await act(async () => {
        fireEvent.press(screen.getByText(words.viewItems));
      });

      expect(screen.getByText('Long Sword +0 · Normal · with skill')).toBeTruthy();
      expect(screen.getByText('helps 2 collections')).toBeTruthy();
      // Collection 1 is unlocked. Of the open ones, 10750000 and the two 40100001 slots are not in
      // the equipment catalog, so they are counted rather than listed.
      expect(text('collection-unlisted-note')).toBe(words.unlistedNote(3));
    });

    it('marks the pieces that need a skill, with a legend, but only once names say they are equipment', async () => {
      makeViewerWithAvatar();
      await mountGated(jest.fn(() => Promise.resolve(ok(GAME_SHEETS))));

      expect(screen.getByTestId('collection-skill-legend')).toBeTruthy();
      // Collection 3 asks for the Long Sword (equipment, skill) and 10310000 (a Plate Armor here,
      // also equipment): one line each, both marked.
      const lines = screen.getAllByLabelText(/needs a skill/);
      expect(lines.length).toBeGreaterThan(0);
      // The diamond is hidden from screen readers on purpose, so the query has to ask for it.
      const marks = screen.getAllByTestId('skill-mark', { includeHiddenElements: true });
      expect(marks.length).toBeGreaterThan(lines.length - 1);
    });

    it('draws no mark and no legend on a sheet handed in without names', async () => {
      makeViewerWithAvatar();
      await mount();

      expect(screen.queryByTestId('collection-skill-legend')).toBeNull();
      expect(screen.queryAllByTestId('skill-mark')).toEqual([]);
    });

    it('says it could not load and tries again when asked, without a list in the meantime', async () => {
      makeViewerWithAvatar();
      const read = jest
        .fn()
        .mockResolvedValueOnce(err({ reason: 'OFFLINE', message: 'down' }))
        .mockResolvedValueOnce(ok(GAME_SHEETS));
      await mountGated(read);

      expect(screen.getByText(words.sheetFailedOffline)).toBeTruthy();
      expect(screen.queryByTestId('collection-list')).toBeNull();

      await press('collection-sheets-retry');

      expect(read).toHaveBeenCalledTimes(2);
      expect(text('collection-progress')).toBe('1 of 6 unlocked');
    });

    it('refuses a collection sheet it cannot parse instead of showing a shorter list', async () => {
      makeViewerWithAvatar();
      const read = jest.fn(() =>
        Promise.resolve(ok({ ...GAME_SHEETS, collectionCsv: 'id,item_id1\r\n1,notanumber' })),
      );
      await mountGated(read);

      expect(screen.getByText(words.sheetMalformed)).toBeTruthy();
      expect(screen.queryByTestId('collection-list')).toBeNull();
    });
  });
});
