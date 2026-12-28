/**
 * Buying the stones of a level from its row (ADR-0057), with a fake market, chain and sender. The
 * build's switch stays off, so `resolveMode` is replaced to let the live sheet be seen.
 */

import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ok, type AvatarRunes, type RuneSheets, type StoneOffer } from '@/core/common';
import { parsePurchaseLog } from '@/core/common/purchaseLog';
import { transactionId } from '@/core/common/transaction';
import { ArenaDataProvider, createSheetLibrary } from '@/core/data';
import {
  TEST_AGENT_ADDRESS,
  createFakeTransactionSource,
  createStubLiveData,
  createTestDatabase,
  createTestRepository,
  writeTestKeystore,
  type TestDatabase,
} from '@/core/testing';
import { RUNE_SHEETS } from '@/core/testing/runeFixtures';

import { RunesScreen } from './RunesScreen';
import { runesStrings as words } from './strings';

jest.mock('@/core/common/purchasePolicy', () => ({
  ...jest.requireActual('@/core/common/purchasePolicy'),
  resolveMode: (stored: string | null) => (stored === 'live' ? 'live' : 'dry-run'),
}));
jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn() }) }));

const METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 24, left: 0, right: 0, bottom: 16 },
};
const AVATAR = {
  planet: 'heimdall',
  address: '0x1023d8f22c6f5a8701e56a95e18fb2dbe436b41f',
} as const;
const T = 'RUNESTONE_FENRIR1';
const PASSPHRASE = 'hunter2';
const heldWith = (stones: number): AvatarRunes => ({
  levels: new Map([[10001, 1]]),
  stones: new Map([[T, stones]]),
  crystal: 4000,
  ncg: 12.7,
  avatarLevel: 100,
  agentAddress: `0x${TEST_AGENT_ADDRESS}`,
});
const lot = (n: number, price: number, quantity: number) => ({
  productId: `00000000-0000-0000-0000-${String(n).padStart(12, '0')}`,
  ticker: T,
  price,
  quantity,
  sellerAgentAddress: 'f0',
});
/** 55 stones are missing: lots 1 and 2 for 3 NCG, and lot 3 alone for 9. */
const THREE = [lot(1, 2, 50), lot(2, 1, 20), lot(3, 9, 100)];
let LOTS = THREE;

describe('StonesSheet', () => {
  let handle: TestDatabase;
  let mode: 'live' | 'dry-run';
  let batchLimit: number | null;
  let log: string | null;
  let held: AvatarRunes;
  let sold: string[];
  let onChainTicker: string;
  let late: boolean;
  let staged: Uint8Array[];

  beforeEach(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    handle = createTestDatabase();
    LOTS = THREE;
    mode = 'live';
    batchLimit = 50;
    log = null;
    held = heldWith(5);
    sold = [];
    onChainTicker = T;
    late = false;
    staged = [];
  });
  afterEach(async () => {
    await cleanup();
    handle.close();
  });

  const press = async (testID: string): Promise<void> => {
    await act(async () => {
      fireEvent.press(screen.getByTestId(testID));
    });
  };
  const open = async (): Promise<void> => {
    const { repository } = createTestRepository(handle.db);
    jest.spyOn(repository, 'getViewerAvatar').mockReturnValue(AVATAR);
    const runeSheets = createSheetLibrary<RuneSheets>({
      source: { name: 'test', read: () => Promise.resolve(ok(RUNE_SHEETS)) },
    });
    const transactions = createFakeTransactionSource();
    const gold = await transactions.goldCurrency('heimdall');
    if (!gold.ok) throw new Error('no gold');
    const offerOf = (id: string): StoneOffer | null => {
      const found = LOTS.find((each) => each.productId === id);
      return found === undefined || sold.includes(id)
        ? null
        : {
            productId: id,
            ticker: onChainTicker,
            quantity: found.quantity,
            currency: gold.value.currency,
            rawPrice: BigInt(found.price * 100),
            sellerAgent: new Uint8Array(20).fill(1),
            sellerAvatar: new Uint8Array(20).fill(2),
          };
    };
    await render(
      <SafeAreaProvider initialMetrics={METRICS}>
        <ArenaDataProvider
          value={{
            repository,
            useLiveData: createStubLiveData(),
            runeSheets,
            runes: { name: 'test', readRunes: () => Promise.resolve(ok(held)) },
            stoneMarket: {
              name: 'test',
              scanStones: (_planet, ticker) => Promise.resolve(ok(ticker === T ? LOTS : [])),
            },
            stoneOffers: {
              name: 'test',
              readOffers: (_planet, ids) => Promise.resolve(ok(ids.map(offerOf))),
            },
            transactions,
            keystore: { get: () => writeTestKeystore(PASSPHRASE), set: () => {}, clear: () => {} },
            purchases: {
              getLimit: () => 10,
              setLimit: () => {},
              getBatchLimit: () => batchLimit,
              setBatchLimit: () => {},
              getLog: () => log,
              setLog: (json) => {
                log = json;
              },
              getMode: () => mode,
              setMode: () => {},
            },
            sender: {
              name: 'fake',
              stage: (_planet, signed) => {
                staged.push(signed);
                return Promise.resolve(ok(transactionId(signed)));
              },
              result: () => {
                if (!late) held = heldWith(75);
                return Promise.resolve(ok({ status: 'SUCCESS', blockIndex: 9, exceptions: [] }));
              },
            },
          }}
        >
          <RunesScreen />
        </ArenaDataProvider>
      </SafeAreaProvider>,
    );
    await act(async () => {});
    expect(screen.queryByTestId('runes-buy-10001')).toBeNull();
    await press('runes-prices-read');
    await press('runes-buy-10001');
  };
  const text = (testID: string): unknown => screen.getByTestId(testID).props.children;
  const id = (n: number): string => lot(n, 0, 0).productId;
  const row = (n: number): string => `stones-lot-${id(n)}`;
  const said = (what: string | RegExp) =>
    waitFor(() => screen.getByText(what), { timeout: 10_000 });
  const confirm = async (): Promise<void> => {
    await press('stones-real');
    await act(async () => {
      fireEvent.changeText(screen.getByTestId('stones-passphrase'), PASSPHRASE);
    });
    await press('stones-confirm');
  };

  it('says what is bought and what it leaves, then buys it once and leads to the level', async () => {
    await open();
    expect(text('stones-total')).toBe('70 stones in 2 lots, 3 NCG · 0,0429 per stone');
    expect(text('stones-left')).toBe('Leaves you 9,7 NCG');
    expect(screen.queryByTestId('stones-passphrase')).toBeNull();
    expect(screen.queryByTestId('stones-enhance')).toBeNull();

    await confirm();
    await said(/Bought 70 stones/);
    expect(staged).toHaveLength(1);
    expect(parsePurchaseLog(log).records.map((r) => r.status)).toEqual(['confirmed', 'confirmed']);

    await waitFor(() => screen.getByTestId('stones-enhance'), { timeout: 10_000 });
    await press('stones-enhance');
    expect(screen.queryByTestId('stones-sheet')).toBeNull();
    expect(text('enhance-levels')).toBe('Level 1 to 2');
    expect(staged).toHaveLength(1);
  }, 20_000);

  it('does not offer the stones again before the chain shows the ones just bought', async () => {
    late = true;
    await open();
    await confirm();
    await said(/Bought 70 stones/);
    expect(screen.queryByTestId('stones-enhance')).toBeNull();
    await press('stones-close');
    // Lot 3 is still on sale and would do as well.
    expect(screen.queryByTestId('runes-buy-10001')).toBeNull();
    expect(screen.getByText(words.settling)).toBeTruthy();

    held = heldWith(75);
    await waitFor(() => screen.getByTestId('runes-enhance-10001'), { timeout: 10_000 });
    expect(staged).toHaveLength(1);
  }, 20_000);

  it('buys the lots that were tapped, and those alone', async () => {
    await open();
    expect(text('stones-reach')).toBe('You will hold 75 stones, enough for level 2');
    await press(row(1));
    expect(text('stones-total')).toBe('20 stones in 1 lot, 1 NCG · 0,05 per stone');
    expect(text('stones-reach')).toBe('You will hold 25 stones, not enough for level 2');
    await press(row(3));
    expect(text('stones-total')).toBe('120 stones in 2 lots, 10 NCG · 0,0833 per stone');

    await confirm();
    await said(/Bought 120 stones/);
    expect(parsePurchaseLog(log).records.map((r) => r.productId)).toEqual([id(2), id(3)]);
    // What was sent cannot be changed any more.
    expect(screen.queryByTestId('stones-count')).toBeNull();
    expect(screen.queryByTestId(row(1))).toBeNull();
    await press(row(2));
    expect(text('stones-total')).toContain('120 stones');
  });

  it('chooses the lots for a further level', async () => {
    await open();
    expect(text('stones-count')).toBe('Level 2');
    await press('stones-more');
    expect(text('stones-count')).toBe('Level 3');
    expect(text('stones-total')).toBe('150 stones in 2 lots, 11 NCG · 0,0733 per stone');
    // Level 2 takes 3000 of the 4000 crystal.
    expect(text('stones-reach')).toBe(
      'You will hold 155 stones, enough for level 3, but the crystal or NCG stop at level 2',
    );
  });

  it('asks for no passphrase with no lot, or with more NCG than is held', async () => {
    mode = 'dry-run';
    LOTS = [lot(1, 2, 50), lot(2, 1, 20), lot(3, 10, 100)];
    await open();
    await press(row(1));
    await press(row(2));
    expect(text('stones-total')).toBe(words.stonesNone);
    expect(text('stones-not-yet')).toBe(words.stonesChoose);
    expect(screen.queryByTestId('stones-passphrase')).toBeNull();
    for (const n of [1, 2, 3]) await press(row(n));
    expect(text('stones-not-yet')).toBe(words.stonesOver);
    expect(screen.queryByTestId('stones-passphrase')).toBeNull();
    await press(row(1));
    expect(screen.getByTestId('stones-passphrase')).toBeTruthy();
  });

  it('holds 20 lots at most, and shows the rest of the list on request', async () => {
    LOTS = Array.from({ length: 25 }, (_, n) => lot(n + 1, 0.1, 1));
    await open();
    // 55 stones are not on sale: nothing is suggested, and one still can choose.
    expect(screen.queryByTestId('stones-count')).toBeNull();
    expect(text('stones-total')).toBe(words.stonesNone);
    expect(screen.queryByTestId(row(11))).toBeNull();
    await press('stones-more-lots');
    await press('stones-more-lots');
    expect(screen.queryByTestId('stones-more-lots')).toBeNull();
    for (let n = 1; n <= 21; n += 1) await press(row(n));
    expect(text('stones-total')).toContain('20 stones in 20 lots');
    expect(screen.getByTestId('stones-full')).toBeTruthy();
    expect(screen.getByTestId(row(21)).props.accessibilityState).toMatchObject({
      checked: false,
      disabled: true,
    });
  });

  it('does not lead to a level that could be paid before anything was bought', async () => {
    held = heldWith(60);
    await open();
    expect(text('stones-count')).toBe('Level 3');
    expect(screen.queryByTestId('stones-enhance')).toBeNull();
  });

  it('sends nothing in a dry run', async () => {
    mode = 'dry-run';
    await open();
    await act(async () => {
      fireEvent.changeText(screen.getByTestId('stones-passphrase'), PASSPHRASE);
    });
    await press('stones-try');
    await said(/nothing sent/);
    expect(staged).toHaveLength(0);
    // Another choice is another question.
    await press(row(1));
    expect(screen.queryByTestId('stones-status')).toBeNull();
  });

  it('buys nothing when a lot was sold, and prices the level again without it', async () => {
    await open();
    sold = [LOTS[0]?.productId ?? ''];
    await confirm();
    await said(/1 of the lots was sold/);
    expect(staged).toHaveLength(0);
    expect(log).toBeNull();

    // What is left can be bought, or the level filled again, without closing.
    expect(text('stones-total')).toBe('20 stones in 1 lot, 1 NCG · 0,05 per stone');
    expect(text('stones-count')).toBe(words.stonesOwn);
    await press('stones-one');
    expect(text('stones-total')).toBe('100 stones in 1 lot, 9 NCG · 0,09 per stone');
    expect(screen.queryByTestId('stones-status')).toBeNull();
  });

  it('buys nothing when the chain holds other stones than the market says', async () => {
    onChainTicker = 'RUNESTONE_CRI';
    await open();
    await confirm();
    await said(/not the one shown here/);
    expect(staged).toHaveLength(0);
  });

  it('says a limit is in the way before asking for the passphrase', async () => {
    batchLimit = null;
    await open();
    expect(text('stones-blocked')).toContain('batch limit');
    expect(screen.queryByTestId('stones-real')).toBeNull();
    expect(screen.getByTestId('stones-open-you')).toBeTruthy();
  });
});
