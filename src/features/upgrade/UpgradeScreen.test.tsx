/**
 * The Upgrade screen from the outside: nothing is read until it is asked, the ranking follows the
 * ceilings and the "only raised" filter says what it hides, and a selection offers to be bought.
 * The sheets and the market are fakes the test controls.
 */

import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import type * as ReactNative from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import {
  err,
  ok,
  type GameSheets,
  type HeldEquipment,
  type InventorySource,
  type MarketListing,
} from '@/core/common';
import {
  ArenaDataProvider,
  createSheetLibrary,
  type MarketLibrary,
  type RosterRepository,
  type SheetLibrary,
} from '@/core/data';
import { createStubLiveData, createTestDatabase, createTestRepository } from '@/core/testing';
import type { TestDatabase } from '@/core/testing';

import { upgradeStrings as words } from './strings';
import { UpgradeScreen } from './UpgradeScreen';

const METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 24, left: 0, right: 0, bottom: 16 },
};

const SHEETS: GameSheets = {
  collectionCsv: 'id',
  equipmentCsv: [
    'id,_name,item_sub_type,grade,elemental_type,exp',
    '10171000,Valkyrie Sword,Weapon,7,Fire,120000000',
    '10181000,Transcendent Sword,Weapon,8,Fire,1200000000',
    '10191000,Ultimate Sword,Weapon,9,Fire,9600000000',
  ].join('\r\n'),
  costumeCsv: 'id',
  materialCsv: 'id',
  consumableCsv: 'id',
  enhancementCsv: ['id,item_sub_type,grade,level,cost,exp', '1,Weapon,8,1,0,1280000000'].join(
    '\r\n',
  ),
  onChain: true,
  source: 'test',
};

const listing = (productId: string, over: Partial<MarketListing>): MarketListing => ({
  productId,
  itemId: 10181000,
  itemSubType: 6,
  level: 0,
  grade: 8,
  elementalType: 1,
  combatPoint: 0,
  price: 10,
  quantity: 1,
  unitPrice: 10,
  hasSkill: false,
  sellerAvatarAddress: '0xavatar',
  sellerAgentAddress: '0xseller',
  tradableId: 't',
  legacy: false,
  registeredBlockIndex: 1,
  ...over,
});

// A grade 9 +0 at 100 NCG (10.4 per Gexp, in range) and a grade 8 +1 at 6 NCG (4.7, in range).
const ULTIMATE = listing('ult', { itemId: 10191000, grade: 9, level: 0, price: 100 });
const RAISED = listing('raised', { itemId: 10181000, grade: 8, level: 1, price: 6 });
const AVATAR = {
  planet: 'heimdall',
  address: '0x1023d8f22c6f5a8701e56a95e18fb2dbe436b41f',
} as const;
// A +0 grade 8 sword holding its base, 1.2 G.
const SWORD: HeldEquipment = {
  itemId: 10181000,
  level: 0,
  hasSkill: false,
  exp: 1_200_000_000,
  tradableId: 'my-sword',
  equipped: false,
};

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));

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

describe('UpgradeScreen', () => {
  let handle: TestDatabase;
  let repository: RosterRepository;
  let sheets: SheetLibrary;
  let scan: jest.Mock;
  let market: MarketLibrary;
  let inventory: InventorySource | undefined;

  const wrapper = () =>
    function Harness({ children }: { children: ReactNode }) {
      return (
        <SafeAreaProvider initialMetrics={METRICS}>
          <ArenaDataProvider
            value={{ repository, useLiveData: createStubLiveData(), sheets, market, inventory }}
          >
            {children}
          </ArenaDataProvider>
        </SafeAreaProvider>
      );
    };

  const mount = async () => {
    await render(<UpgradeScreen />, { wrapper: wrapper() });
    await act(async () => {});
  };
  const press = async (testID: string): Promise<void> => {
    await act(async () => {
      fireEvent.press(screen.getByTestId(testID));
    });
  };
  const text = (testID: string): unknown => screen.getByTestId(testID).props.children;

  beforeEach(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    // The ceilings fall with the calendar and the screen reads the clock, so the prices above only
    // mean "in range" on a fixed day: the day the ramp opens. Only Date is faked; timers stay real.
    jest.useFakeTimers({
      now: new Date('2026-10-28T00:00:00Z'),
      doNotFake: [
        'hrtime',
        'nextTick',
        'performance',
        'queueMicrotask',
        'requestAnimationFrame',
        'cancelAnimationFrame',
        'requestIdleCallback',
        'cancelIdleCallback',
        'setImmediate',
        'clearImmediate',
        'setInterval',
        'clearInterval',
        'setTimeout',
        'clearTimeout',
      ],
    });
    handle = createTestDatabase();
    repository = createTestRepository(handle.db).repository;
    sheets = createSheetLibrary({
      source: { name: 'test', read: () => Promise.resolve(ok(SHEETS)) },
    });
    scan = jest.fn((_planet, _subType, itemId: number) =>
      Promise.resolve(
        ok({
          listings: itemId === 10191000 ? [ULTIMATE] : itemId === 10181000 ? [RAISED] : [],
          readAt: 0,
        }),
      ),
    );
    market = { scan } as unknown as MarketLibrary;
    inventory = undefined;
  });

  afterEach(async () => {
    await cleanup();
    handle.close();
    jest.useRealTimers();
  });

  it('opens "You" from its bar, before the sheets are in and after', async () => {
    await render(<UpgradeScreen />, { wrapper: wrapper() });
    await press('upgrade-you');
    await act(async () => {});
    await press('upgrade-you');

    expect(mockPush.mock.calls).toEqual([['/you'], ['/you']]);
  });

  it('reads nothing until asked, then lists what is in range, best share of the ceiling first', async () => {
    await mount();

    expect(text('upgrade-idle')).toBe(words.nothingYet);
    expect(scan).not.toHaveBeenCalled();

    await press('upgrade-find');

    // Grades 7, 8 and 9: grade 7 starts switched on, and every level is shown.
    expect(scan.mock.calls.map((call) => call[2]).sort()).toEqual([10171000, 10181000, 10191000]);
    // A finished read is told once, in a toast, and leaves no green line behind.
    expect(screen.getByTestId('upgrade-toast')).toBeTruthy();
    expect(screen.getByText(words.status(3, 3, false))).toBeTruthy();
    expect(screen.queryByTestId('upgrade-status')).toBeNull();
    const ids = screen
      .queryAllByTestId(/^upgrade-row-/)
      .map((node) => String(node.props.testID).replace('upgrade-row-', ''));
    expect(ids).toEqual(['raised', 'ult']);
  });

  it('holds only what scopes a read until one exists, and the view filters after it', async () => {
    const chips = ['upgrade-grade-all', 'upgrade-slot-all', 'upgrade-only-raised'];
    const filters = ['upgrade-filters-toggle', 'upgrade-plan', ...chips];
    await mount();

    expect(screen.getByTestId('upgrade-valkyrie')).toBeTruthy();
    expect(screen.getByTestId('upgrade-thresholds-toggle')).toBeTruthy();
    expect(screen.getByText(words.grade7Note)).toBeTruthy();
    for (const id of filters) expect(screen.queryByTestId(id)).toBeNull();

    await press('upgrade-find');

    // The filters are folded to one line, saying what narrows the list; the chips come when asked.
    expect(screen.getByTestId('upgrade-filters-toggle')).toBeTruthy();
    expect(screen.getByTestId('upgrade-plan')).toBeTruthy();
    for (const id of chips) expect(screen.queryByTestId(id)).toBeNull();

    await press('upgrade-filters-toggle');

    for (const id of chips) expect(screen.getByTestId(id)).toBeTruthy();
  });

  it('brings a filter back, still on, after grade 7 clears the read', async () => {
    await mount();
    await press('upgrade-find');
    await press('upgrade-filters-toggle');
    await press('upgrade-only-raised');

    await press('upgrade-valkyrie');

    expect(screen.queryByTestId('upgrade-only-raised')).toBeNull();
    expect(screen.queryByTestId('upgrade-row-raised')).toBeNull();
    expect(text('upgrade-idle')).toBe(words.nothingYet);

    await press('upgrade-find');

    expect(screen.getByTestId('upgrade-only-raised').props.accessibilityState).toMatchObject({
      selected: true,
    });
  });

  it('ends a read that grade 7 interrupts, instead of leaving it running', async () => {
    // A scan that never answers: the read is still running when the pieces change.
    scan.mockImplementation(() => new Promise<never>(() => {}));
    await mount();
    await press('upgrade-find');
    expect(screen.getByTestId('upgrade-stop')).toBeTruthy();

    await press('upgrade-valkyrie');
    await press('upgrade-valkyrie');

    expect(screen.queryByTestId('upgrade-stop')).toBeNull();
    expect(screen.getByTestId('upgrade-find')).toBeTruthy();
  });

  it('goes back to every grade when grade 7 is switched off while filtered on it', async () => {
    await mount();
    await press('upgrade-find');
    await press('upgrade-filters-toggle');
    await press('upgrade-grade-7');

    await press('upgrade-valkyrie');
    await press('upgrade-find');

    expect(screen.queryByTestId('upgrade-grade-7')).toBeNull();
    expect(screen.getByTestId('upgrade-grade-all').props.accessibilityState).toMatchObject({
      selected: true,
    });
    expect(screen.getByTestId('upgrade-row-raised')).toBeTruthy();
  });

  it('keeps another grade filter when grade 7 is switched off', async () => {
    await mount();
    await press('upgrade-find');
    await press('upgrade-filters-toggle');
    await press('upgrade-grade-8');

    await press('upgrade-valkyrie');
    await press('upgrade-find');

    expect(screen.getByTestId('upgrade-grade-8').props.accessibilityState).toMatchObject({
      selected: true,
    });
  });

  it('hides +0 pieces when Only raised is on and says how many qualify', async () => {
    await mount();
    await press('upgrade-find');
    await press('upgrade-filters-toggle');
    await press('upgrade-only-raised');

    expect(screen.queryByTestId('upgrade-row-ult')).toBeNull();
    expect(screen.getByTestId('upgrade-row-raised')).toBeTruthy();
    expect(text('upgrade-left-out')).toBe(words.leftOutAtZero(1));
  });

  it('counts what is over a ceiling set by the owner, without listing it', async () => {
    await mount();
    await press('upgrade-find');
    await press('upgrade-thresholds-toggle');
    await act(async () => {
      fireEvent.changeText(screen.getByTestId('upgrade-ceiling-8'), '4');
    });

    expect(screen.queryByTestId('upgrade-row-raised')).toBeNull();
    expect(text('upgrade-over')).toBe(words.overCeiling(1));
  });

  it('says the default ceiling and bargain threshold of each grade once, in the hint', async () => {
    await mount();
    // Available before any read: they scope what the read will rank.
    await press('upgrade-thresholds-toggle');

    expect(screen.getByText(words.ceilingHint('6'))).toBeTruthy();
    expect(screen.getByText(words.ceilingHint('5'))).toBeTruthy();
    expect(screen.getByText(words.bargainHint('0,8'))).toBeTruthy();
    expect(screen.getByText(words.bargainHint('4'))).toBeTruthy();
    // Not again in the empty field.
    expect(screen.getByTestId('upgrade-ceiling-8').props.placeholder).toBeUndefined();
  });

  it('calls an offer a bargain at the threshold the owner sets', async () => {
    await mount();
    await press('upgrade-find');

    expect(screen.queryByText(words.bandOptimum)).toBeNull();

    await press('upgrade-thresholds-toggle');
    await act(async () => {
      fireEvent.changeText(screen.getByTestId('upgrade-bargain-8'), '5');
    });

    expect(screen.getByText(words.bandOptimum)).toBeTruthy(); // the grade 8 +1 at 4.7 /G
    expect(screen.getByTestId('upgrade-add-bargains')).toBeTruthy();
    // With a value of the owner's own, the line no longer says "default".
    expect(screen.queryByText(words.thresholdsDefault)).toBeNull();
    expect(screen.getByText(words.thresholds)).toBeTruthy();
  });

  it('offers to buy a selection with its total', async () => {
    await mount();
    await press('upgrade-find');
    await press('upgrade-select-raised');

    expect(text('upgrade-bar-title')).toBe('1 piece selected · 6 NCG');
    expect(screen.getByTestId('upgrade-buy')).toBeTruthy();
    // At 2x the note waits for the batch sheet.
    expect(screen.queryByTestId('upgrade-bar-note')).toBeNull();
    await press('upgrade-buy');
    expect(text('upgrade-bar-note')).toBe(words.barNote);
    await press('batch-close');

    await press('upgrade-clear');

    expect(screen.queryByTestId('upgrade-bar')).toBeNull();
  });

  it('keeps the note in the bar at 1x, and does not repeat it in the sheet', async () => {
    const window = atOneX();
    await mount();
    await press('upgrade-find');
    await press('upgrade-select-raised');

    expect(text('upgrade-bar-note')).toBe(words.barNote);
    await press('upgrade-buy');

    expect(screen.getAllByTestId('upgrade-bar-note')).toHaveLength(1);
    window.mockRestore();
  });

  it('says why the sheets failed and tries again', async () => {
    let attempt = 0;
    sheets = createSheetLibrary({
      source: {
        name: 'test',
        read: () =>
          Promise.resolve(
            attempt++ === 0 ? err({ reason: 'OFFLINE', message: 'down' }) : ok(SHEETS),
          ),
      },
    });
    await mount();

    expect(screen.getByText(words.sheetFailedOffline)).toBeTruthy();

    await press('upgrade-sheets-retry');

    expect(screen.getByTestId('upgrade-find')).toBeTruthy();
  });

  it('warns that the sheets are older than the chain when the node was not read', async () => {
    sheets = createSheetLibrary({
      source: { name: 'test', read: () => Promise.resolve(ok({ ...SHEETS, onChain: false })) },
    });
    await mount();

    expect(text('upgrade-not-on-chain')).toBe(words.notOnChain);
  });

  describe('the planner', () => {
    const withAvatar = (): void => {
      const me = repository.createPlayer({
        name: 'Xyrerris',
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
      if (!me.ok) throw new Error('fixture: the player was refused');
      expect(repository.setViewerId(me.value.id).ok).toBe(true);
      expect(repository.setViewerAvatar(AVATAR).ok).toBe(true);
    };
    const bag = (equipment: HeldEquipment[]): InventorySource => ({
      name: 'test',
      readInventory: () =>
        Promise.resolve(ok({ equipment, stackable: new Map(), source: 'test', readAt: 0 })),
    });

    it('is out of reach until the market has been read', async () => {
      await mount();

      expect(screen.queryByTestId('upgrade-plan')).toBeNull();
    });

    it('plans the cheapest material for a piece of the bag and selects it for the cart', async () => {
      withAvatar();
      inventory = bag([SWORD]);
      await mount();
      await press('upgrade-find');
      await press('upgrade-plan');
      await act(async () => {});

      await press('planner-piece-my-sword');

      expect(text('planner-target')).toBe(words.plannerTarget(1));
      // +0 to +1 takes 0.08 G more; the raised piece (1.28 G, 6 NCG) is the cheapest per Gexp.
      expect(screen.getByText(words.planBuy(1, '6'))).toBeTruthy();

      await press('planner-select');

      expect(screen.queryByTestId('planner-sheet')).toBeNull();
      expect(text('upgrade-bar-title')).toBe('1 piece selected · 6 NCG');
    });

    it('folds the list once a piece is chosen, and Change opens it again', async () => {
      withAvatar();
      inventory = bag([SWORD, { ...SWORD, tradableId: 'other', hasSkill: true }]);
      await mount();
      await press('upgrade-find');
      await press('upgrade-plan');
      await act(async () => {});

      await press('planner-piece-my-sword');

      expect(screen.queryByTestId('planner-piece-other')).toBeNull();
      expect(screen.getByTestId('planner-chosen')).toBeTruthy();

      await press('planner-change');

      expect(screen.getByTestId('planner-piece-other')).toBeTruthy();
    });

    it('pins the select action with Close beside it once there is a plan, and not before', async () => {
      withAvatar();
      inventory = bag([SWORD]);
      await mount();
      await press('upgrade-find');
      await press('upgrade-plan');
      await act(async () => {});

      // Choosing a piece: no footer, the header carries Close.
      expect(screen.queryByTestId('planner-sheet-footer')).toBeNull();
      expect(screen.getAllByTestId('planner-close')).toHaveLength(1);

      await press('planner-piece-my-sword');

      const footer = within(screen.getByTestId('planner-sheet-footer'));
      expect(footer.getByTestId('planner-select')).toBeTruthy();
      expect(footer.getByTestId('planner-close')).toBeTruthy();
      expect(screen.getAllByTestId('planner-close')).toHaveLength(1);
      // The lowest target is the piece's level + 1: the minus is disabled there.
      expect(screen.getByTestId('planner-lower').props.accessibilityState.disabled).toBe(true);
    });

    it('has no footer when the bag cannot be read', async () => {
      await mount();
      await press('upgrade-find');
      await press('upgrade-plan');
      await act(async () => {});

      expect(screen.queryByTestId('planner-sheet-footer')).toBeNull();
      expect(screen.getByTestId('planner-close')).toBeTruthy();
    });

    it('filters the pieces by slot', async () => {
      withAvatar();
      inventory = bag([SWORD]);
      await mount();
      await press('upgrade-find');
      await press('upgrade-plan');
      await act(async () => {});

      await press('planner-slot-Ring');

      expect(screen.queryByTestId('planner-piece-my-sword')).toBeNull();
      expect(screen.getByTestId('planner-none-in-slot')).toBeTruthy();

      await press('planner-slot-Weapon');

      expect(screen.getByTestId('planner-piece-my-sword')).toBeTruthy();
    });

    it('says why the bag cannot be read when there is no avatar', async () => {
      await mount();
      await press('upgrade-find');
      await press('upgrade-plan');
      await act(async () => {});

      expect(text('planner-no-avatar')).toBe(words.plannerNoAvatar);
    });
  });
});
