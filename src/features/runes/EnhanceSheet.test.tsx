/**
 * Enhancing from a rune's row (ADR-0056), with a fake node and a fake sender: nothing here reaches a
 * chain. The build's switch stays off, so `resolveMode` is replaced to let the live sheet be seen.
 *
 * What each case is for: only the confirmation sends, a rune that moved is not signed for, and what
 * is not known is never said to have failed.
 */

import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ok, type AvatarRunes, type RuneSheets, type TransactionStatus } from '@/core/common';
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

import { EnhanceSheet } from './EnhanceSheet';
import { RunesScreen } from './RunesScreen';
import { Settling } from './settling';
import { runesStrings as words } from './strings';

jest.mock('@/core/common/purchasePolicy', () => ({
  ...jest.requireActual('@/core/common/purchasePolicy'),
  resolveMode: (stored: string | null) => (stored === 'live' ? 'live' : 'dry-run'),
}));
const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));

const METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 24, left: 0, right: 0, bottom: 16 },
};
const AVATAR = {
  planet: 'heimdall',
  address: '0x1023d8f22c6f5a8701e56a95e18fb2dbe436b41f',
} as const;
const PASSPHRASE = 'hunter2';
const heldAt = (level: number, stones: number, crystal = 4000, ncg = 12.7): AvatarRunes => ({
  levels: new Map([[10001, level]]),
  stones: new Map([['RUNESTONE_FENRIR1', stones]]),
  crystal,
  ncg,
  avatarLevel: 100,
  agentAddress: `0x${TEST_AGENT_ADDRESS}`,
});

describe('EnhanceSheet', () => {
  let handle: TestDatabase;
  let mode: 'live' | 'dry-run';
  let keystoreText: string | null;
  let log: string | null;
  let held: AvatarRunes;
  let status: TransactionStatus;
  let after: AvatarRunes;
  let limit: number | null;
  let staged: Uint8Array[];

  beforeEach(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    mockPush.mockClear();
    handle = createTestDatabase();
    mode = 'live';
    keystoreText = writeTestKeystore(PASSPHRASE);
    log = null;
    held = heldAt(1, 70);
    after = heldAt(2, 10);
    limit = null;
    status = 'SUCCESS';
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
  const open = async (rune = '10001'): Promise<void> => {
    const { repository } = createTestRepository(handle.db);
    jest.spyOn(repository, 'getViewerAvatar').mockReturnValue(AVATAR);
    const runeSheets = createSheetLibrary<RuneSheets>({
      source: { name: 'test', read: () => Promise.resolve(ok(RUNE_SHEETS)) },
    });
    await render(
      <SafeAreaProvider initialMetrics={METRICS}>
        <ArenaDataProvider
          value={{
            repository,
            useLiveData: createStubLiveData(),
            runeSheets,
            runes: { name: 'test', readRunes: () => Promise.resolve(ok(held)) },
            stoneMarket: { name: 'test', scanStones: () => Promise.resolve(ok([])) },
            transactions: createFakeTransactionSource(),
            keystore: { get: () => keystoreText, set: () => {}, clear: () => {} },
            purchases: {
              getLimit: () => limit,
              setLimit: () => {},
              getBatchLimit: () => null,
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
                if (status === 'SUCCESS') held = after;
                return Promise.resolve(ok({ status, blockIndex: 9, exceptions: ['A.Odd'] }));
              },
            },
          }}
        >
          <RunesScreen />
        </ArenaDataProvider>
      </SafeAreaProvider>,
    );
    await act(async () => {});
    await press(`runes-enhance-${rune}`);
  };
  const type = async (text: string): Promise<void> => {
    await act(async () => {
      fireEvent.changeText(screen.getByTestId('enhance-passphrase'), text);
    });
  };
  const said = (text: string | RegExp) =>
    waitFor(() => screen.getByText(text), { timeout: 10_000 });
  const text = (testID: string): unknown => screen.getByTestId(testID).props.children;

  it('is offered only where the level can be paid, and says what it takes and leaves', async () => {
    await open();
    expect(screen.queryByTestId('runes-enhance-10051')).toBeNull();
    expect(text('enhance-levels')).toBe('Level 1 to 2');
    expect(text('enhance-cost')).toBe('Costs 60 stones · 3.000 crystal');
    expect(text('enhance-left')).toBe('Leaves you 10 stones · 1.000 crystal');
  });

  it('sends only from the confirmation, once, and shows the new level', async () => {
    await open();
    expect(screen.queryByTestId('enhance-passphrase')).toBeNull();
    await press('enhance-real');
    expect(staged).toHaveLength(0);
    await type(PASSPHRASE);
    await press('enhance-confirm');
    await said(/the rune is at level 2/);

    expect(staged).toHaveLength(1);
    expect(parsePurchaseLog(log).records.map((r) => r.status)).toEqual(['confirmed']);
    expect(screen.queryByTestId('enhance-real')).toBeNull();
    expect(JSON.stringify(log)).not.toContain(PASSPHRASE);
    // The row behind the sheet was read again.
    await said('Level 2 of 3');
  });

  it('opens on the most levels, and the cost follows the choice', async () => {
    held = heldAt(1, 130, 6500);
    after = heldAt(3, 10, 500);
    await open();
    expect(text('enhance-levels')).toBe('Level 1 to 3');
    expect(text('enhance-count')).toBe('2 levels');
    expect(text('enhance-cost')).toBe('Costs 120 stones · 6.000 crystal');
    expect(text('enhance-left')).toBe('Leaves you 10 stones · 500 crystal');

    await press('enhance-fewer');
    expect(text('enhance-levels')).toBe('Level 1 to 2');
    expect(text('enhance-cost')).toBe('Costs 60 stones · 3.000 crystal');
    await press('enhance-max');

    await press('enhance-real');
    await type(PASSPHRASE);
    await press('enhance-confirm');
    await said(/the rune is at level 3/);
    expect(staged).toHaveLength(1);
    expect(Buffer.from(staged[0] ?? []).toString('latin1')).toContain('u1:tu1:2');
    // What was paid for can no longer be changed.
    expect(screen.queryByTestId('enhance-count')).toBeNull();
  });

  it('offers nothing on the old level, and shows the new one once the chain has it', async () => {
    held = heldAt(1, 130, 6500);
    // A node says SUCCESS a block before its state has the result.
    after = held;
    await open();
    await press('enhance-one');
    await press('enhance-real');
    await type(PASSPHRASE);
    await press('enhance-confirm');
    await said(/the rune is at level 2/);
    await press('enhance-close');
    expect(screen.getByText(words.settling)).toBeTruthy();
    expect(screen.queryByTestId('runes-enhance-10001')).toBeNull();

    held = heldAt(2, 70, 3500);
    await said('Level 2 of 3');
    expect(screen.queryByText(words.settling)).toBeNull();
    await press('runes-enhance-10001');
    expect(text('enhance-levels')).toBe('Level 2 to 3');
    expect(staged).toHaveLength(1);
  }, 20_000);

  it('forgets what a dry run said when the levels change', async () => {
    mode = 'dry-run';
    held = heldAt(1, 130, 6500);
    await open();
    await type(PASSPHRASE);
    await press('enhance-try');
    await said(/nothing sent/);
    await press('enhance-one');
    expect(screen.queryByTestId('enhance-status')).toBeNull();
    expect(screen.getByTestId('enhance-try')).toBeTruthy();
    expect(staged).toHaveLength(0);
  });

  it('says the NCG limit is in the way before the passphrase, and not for fewer levels', async () => {
    held = {
      ...heldAt(1, 0, 9000),
      levels: new Map(),
      stones: new Map([['RUNESTONE_MJOLNIR', 300]]),
    };
    limit = 2;
    await open('10051');
    expect(text('enhance-cost')).toBe('Costs 300 stones · 5.000 crystal · 3 NCG');
    expect(text('enhance-blocked')).toContain('limit of 2 NCG');
    expect(screen.queryByTestId('enhance-real')).toBeNull();
    await press('enhance-one');
    expect(screen.queryByTestId('enhance-blocked')).toBeNull();
    expect(screen.getByTestId('enhance-real')).toBeTruthy();
  });

  it('moves by ten where there are many levels, never past the ends', async () => {
    const { repository } = createTestRepository(handle.db);
    const steps = Array.from({ length: 12 }, (_, index) => ({
      runeId: 10001,
      ticker: 'RUNESTONE_FENRIR1',
      from: 1,
      levels: index + 1,
      stones: index + 1,
      crystal: 0,
      ncg: 0,
    }));
    await render(
      <SafeAreaProvider initialMetrics={METRICS}>
        <ArenaDataProvider value={{ repository, useLiveData: createStubLiveData() }}>
          <EnhanceSheet
            avatar={AVATAR}
            name="Fenrir"
            steps={steps}
            held={held}
            gainOf={() => null}
            onClose={() => {}}
            settling={new Settling()}
          />
        </ArenaDataProvider>
      </SafeAreaProvider>,
    );
    const seen = [text('enhance-count')];
    for (const by of ['-10', '-10', '10', '10']) {
      await press(`enhance-by-${by}`);
      seen.push(text('enhance-count'));
    }
    expect(seen).toEqual(['12 levels', '2 levels', '1 level', '11 levels', '12 levels']);
  });

  it('sends nothing in a dry run', async () => {
    mode = 'dry-run';
    await open();
    expect(screen.queryByTestId('enhance-real')).toBeNull();
    await type(PASSPHRASE);
    await press('enhance-try');
    await said(/nothing sent/);
    expect(staged).toHaveLength(0);
  });

  it('refuses a wrong passphrase, and a rune that has moved since', async () => {
    await open();
    await press('enhance-real');
    await type('nope');
    await press('enhance-confirm');
    await said(words.spendWrong);

    held = heldAt(2, 70);
    await press('enhance-real');
    await type(PASSPHRASE);
    await press('enhance-confirm');
    await said(/at level 2 now, not 1/);
    expect(staged).toHaveLength(0);
    expect(log).toBeNull();
  });

  it('says why the chain refused it', async () => {
    status = 'FAILURE';
    await open();
    await press('enhance-real');
    await type(PASSPHRASE);
    await press('enhance-confirm');
    await said(words.spendRefused('Odd.'));
    expect(screen.getByTestId('runes-enhance-10001')).toBeTruthy();
    expect(parsePurchaseLog(log).records.at(-1)?.status).toBe('failed');
  });

  it('sends the person to the wallet when there is no keystore', async () => {
    keystoreText = null;
    await open();
    expect(screen.queryByTestId('enhance-real')).toBeNull();
    await press('enhance-open-you');
    expect(mockPush).toHaveBeenCalledWith('/you/wallet');
    expect(screen.queryByTestId('enhance-sheet')).toBeNull();
  });
});
