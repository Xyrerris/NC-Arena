/**
 * The Runes screen from the outside: no avatar, a reading, a failure that says which one it is, and
 * a refresh that fails over figures that stay.
 */

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { err, ok, type AvatarRunes, type RuneSheets } from '@/core/common';
import { ArenaDataProvider, createSheetLibrary, type RosterRepository } from '@/core/data';
import { createStubLiveData, createTestDatabase, createTestRepository } from '@/core/testing';
import type { TestDatabase } from '@/core/testing';
import { RUNE_SHEETS } from '@/core/testing/runeFixtures';

import { RunesScreen } from './RunesScreen';
import { runesStrings as words } from './strings';

const METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 24, left: 0, right: 0, bottom: 16 },
};
const AVATAR = {
  planet: 'heimdall',
  address: '0x1023d8f22c6f5a8701e56a95e18fb2dbe436b41f',
} as const;
const HELD: AvatarRunes = {
  levels: new Map([[10001, 1]]),
  stones: new Map([
    ['RUNESTONE_FENRIR1', 60],
    ['RUNESTONE_MJOLNIR', 0],
    ['RUNESTONE_CRI', 0],
  ]),
  crystal: 3000,
  ncg: 12.7,
  avatarLevel: 100,
  agentAddress: '0xabc0000000000000000000000000000000000001',
};

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));

describe('RunesScreen', () => {
  let handle: TestDatabase;
  let repository: RosterRepository;
  let readRunes: jest.Mock;
  let sheets: RuneSheets;
  let scanStones: jest.Mock;

  beforeEach(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    mockPush.mockClear();
    handle = createTestDatabase();
    repository = createTestRepository(handle.db).repository;
    jest.spyOn(repository, 'getViewerAvatar').mockReturnValue(AVATAR);
    readRunes = jest.fn(() => Promise.resolve(ok(HELD)));
    sheets = { ...RUNE_SHEETS };
    scanStones = jest.fn((_planet: string, ticker: string) =>
      Promise.resolve(
        ok([{ productId: ticker, ticker, price: 5, quantity: 500, sellerAgentAddress: 'f0' }]),
      ),
    );
  });
  afterEach(async () => {
    await cleanup();
    handle.close();
  });

  const mount = async (): Promise<void> => {
    const runeSheets = createSheetLibrary<RuneSheets>({
      source: { name: 'test', read: () => Promise.resolve(ok(sheets)) },
    });
    await render(
      <SafeAreaProvider initialMetrics={METRICS}>
        <ArenaDataProvider
          value={{
            repository,
            useLiveData: createStubLiveData(),
            runeSheets,
            runes: { name: 'test', readRunes },
            stoneMarket: { name: 'test', scanStones },
          }}
        >
          <RunesScreen />
        </ArenaDataProvider>
      </SafeAreaProvider>,
    );
    await act(async () => {});
  };
  const press = async (testID: string): Promise<void> => {
    await act(async () => {
      fireEvent.press(screen.getByTestId(testID));
    });
  };
  const text = (testID: string): unknown => screen.getByTestId(testID).props.children;

  it('asks for the avatar when there is none, and reads nothing', async () => {
    jest.spyOn(repository, 'getViewerAvatar').mockReturnValue(null);
    await mount();
    await press('runes-open-viewer');

    expect(mockPush).toHaveBeenCalledWith('/you/avatar');
    expect(readRunes).not.toHaveBeenCalled();
  });

  it('shows what is owned, held and ready', async () => {
    await mount();

    expect(readRunes).toHaveBeenCalledWith(AVATAR, [
      'RUNESTONE_FENRIR1',
      'RUNESTONE_MJOLNIR',
      'RUNESTONE_CRI',
    ]);
    expect(text('runes-owned')).toBe('1 of 3 runes');
    expect(text('runes-balance')).toBe('You hold 3.000 crystal and 12 NCG');
    expect(text('runes-ready')).toBe(words.ready(1));
    expect(screen.getByTestId('runes-row-10001').props.accessibilityLabel).toContain(
      'Can reach level',
    );
  });

  it('narrows the list, and resets', async () => {
    await mount();
    await press('runes-filters-toggle');
    await press('runes-status-MISSING');
    expect(screen.queryByTestId('runes-row-10001')).toBeNull();
    await press('runes-stat-HP');
    expect(screen.getByTestId('runes-empty')).toBeTruthy();

    await press('runes-filters-reset');
    expect(screen.getByTestId('runes-row-10001')).toBeTruthy();
    expect(text('runes-filters-summary')).toBe(words.filtersNone);
  });

  it('searches by name as it is typed, and Reset clears it', async () => {
    await mount();
    const type = (name: string) =>
      act(async () => {
        fireEvent.changeText(screen.getByTestId('runes-search'), name);
      });
    await type('fenr');
    expect(screen.getByTestId('runes-row-10001')).toBeTruthy();
    expect(screen.queryByTestId('runes-row-10035')).toBeNull();
    expect(text('runes-filters-summary')).toBe('“fenr”');
    await type('fenrz');
    expect(screen.getByTestId('runes-empty')).toBeTruthy();

    await press('runes-filters-reset');
    expect(screen.getByTestId('runes-search').props.value).toBe('');
    expect(screen.getByTestId('runes-row-10035')).toBeTruthy();
  });

  it('reads the market only when asked, and sorts by what is worth most', async () => {
    await mount();
    expect(scanStones).not.toHaveBeenCalled();
    expect(screen.queryByTestId('runes-sort-CP')).toBeNull();

    await press('runes-prices-read');
    expect(scanStones).toHaveBeenCalledTimes(3);
    expect(screen.getByTestId('runes-sort-CP').props.accessibilityState).toMatchObject({
      selected: true,
    });
    expect(screen.getByTestId('runes-row-10051').props.accessibilityLabel).toContain('5 NCG');
    expect(screen.queryByTestId('runes-prices-status')).toBeNull();
  });

  it('finds the stones of one rune and opens its sheet, with no word on the others', async () => {
    await mount();
    await press('runes-find-10051');
    expect(scanStones.mock.calls.map((call: unknown[]) => call[1])).toEqual(['RUNESTONE_MJOLNIR']);
    expect(text('stones-total')).toContain('500 stones in 1 lot, 5 NCG');

    await press('stones-close');
    expect(screen.getByTestId('runes-buy-10051')).toBeTruthy();
    expect(screen.queryByTestId('runes-find-10051')).toBeNull();
    expect(screen.getByTestId('runes-find-10001')).toBeTruthy();
    expect(screen.getByTestId('runes-row-10001').props.accessibilityLabel).not.toContain(
      'stones missing',
    );
    // All of them can still be read.
    expect(screen.queryByTestId('runes-sort-CP')).toBeNull();
    await press('runes-prices-read');
    expect(scanStones).toHaveBeenCalledTimes(4);
    expect(screen.queryByTestId('runes-find-10001')).toBeNull();
  });

  it('says in the row when one search fails or finds nothing, and opens no sheet', async () => {
    await mount();
    scanStones.mockResolvedValueOnce(err({ reason: 'OFFLINE', message: 'x' }));
    await press('runes-find-10051');
    const said = () => screen.getByTestId('runes-row-10051').props.accessibilityLabel as string;
    expect(said()).toContain(words.priceUnread);
    expect(screen.queryByTestId('runes-prices-failed')).toBeNull();

    scanStones.mockResolvedValueOnce(ok([]));
    await press('runes-find-10051');
    expect(said()).toContain(words.noneOnSale);
    expect(screen.queryByTestId('runes-find-10051')).toBeNull();
    scanStones.mockResolvedValueOnce(ok([]));
    await press('runes-find-10001');
    expect(screen.getByTestId('runes-row-10001').props.accessibilityLabel).toContain(
      words.noneToStock,
    );
    expect(screen.queryByTestId('stones-sheet')).toBeNull();
  });

  it('looks for one at a time, and opens nothing over another sheet', async () => {
    let answer: (lots: unknown) => void = () => undefined;
    scanStones.mockImplementationOnce(() => new Promise((resolve) => (answer = resolve)));
    await mount();
    await press('runes-find-10051');
    const state = (id: number) =>
      screen.getByTestId(`runes-find-${id}`).props.accessibilityState as object;
    expect(state(10051)).toMatchObject({ busy: true, disabled: true });
    expect(state(10035)).toMatchObject({ busy: false, disabled: true });
    await press('runes-enhance-10001');
    await act(async () => {
      answer(
        ok([
          {
            productId: 'x',
            ticker: 'RUNESTONE_MJOLNIR',
            price: 5,
            quantity: 500,
            sellerAgentAddress: 'f0',
          },
        ]),
      );
    });
    expect(screen.queryByTestId('stones-sheet')).toBeNull();
    expect(screen.getByTestId('enhance-sheet')).toBeTruthy();
    await press('enhance-close');
    expect(screen.getByTestId('runes-buy-10051')).toBeTruthy();
  });

  it('shows only the stones to buy, and all again', async () => {
    await mount();
    expect(screen.queryByTestId('runes-to-buy')).toBeNull();
    await press('runes-prices-read');
    await press('runes-to-buy');
    expect(screen.getByTestId('runes-row-10051')).toBeTruthy();
    // It already holds the 60 stones of its next level.
    expect(screen.queryByTestId('runes-row-10001')).toBeNull();
    expect(text('runes-filters-summary')).toBe(words.toBuyOnly);

    await press('runes-to-buy');
    expect(screen.getByTestId('runes-row-10001')).toBeTruthy();
  });

  it('reads again only the stones that failed', async () => {
    scanStones.mockResolvedValueOnce(err({ reason: 'OFFLINE', message: 'x' }));
    await mount();
    await press('runes-prices-read');
    expect(text('runes-prices-failed')).toBe(words.pricesFailed(1));

    await press('runes-prices-retry');
    expect(scanStones).toHaveBeenCalledTimes(4);
    expect(scanStones.mock.calls[3]?.[1]).toBe('RUNESTONE_FENRIR1');
    expect(screen.queryByTestId('runes-prices-failed')).toBeNull();
  });

  it('stops, and keeps what was read', async () => {
    scanStones.mockImplementationOnce(() => new Promise(() => undefined));
    await mount();
    await press('runes-prices-read');
    expect(text('runes-prices-status')).toBe(words.reading(2, 3));

    await press('runes-prices-stop');
    expect(text('runes-prices-status')).toBe(words.readStopped(2, 3));
    expect(screen.getByTestId('runes-row-10051').props.accessibilityLabel).toContain('5 NCG');
  });

  it.each([
    ['OFFLINE', words.offline],
    ['NO_STATE', words.noState],
  ])('says why a reading failed (%s), and tries again', async (reason, message) => {
    readRunes.mockResolvedValueOnce(err({ reason, message: 'x' }));
    await mount();
    expect(screen.getByText(message)).toBeTruthy();

    await press('runes-retry');
    expect(text('runes-owned')).toBe('1 of 3 runes');
  });

  it('does not show an address with no avatar as an empty set of runes', async () => {
    readRunes.mockResolvedValueOnce(ok(null));
    await mount();
    expect(screen.getByText(words.noSuchAvatar)).toBeTruthy();
    expect(screen.queryByTestId('runes-list')).toBeNull();
  });

  it('says when the sheets cannot be read', async () => {
    sheets = { ...RUNE_SHEETS, costCsv: 'id' };
    await mount();
    expect(screen.getByText(words.malformed)).toBeTruthy();
  });

  it('keeps the figures when a refresh fails, and says so', async () => {
    await mount();
    readRunes.mockResolvedValueOnce(err({ reason: 'OFFLINE', message: 'x' }));
    await act(async () => {
      const list = screen.getByTestId('runes-list').props as {
        refreshControl: { props: { onRefresh: () => void } };
      };
      list.refreshControl.props.onRefresh();
    });

    expect(text('runes-refresh-error')).toBe(`${words.offline} ${words.stale}`);
    expect(text('runes-owned')).toBe('1 of 3 runes');
  });
});
