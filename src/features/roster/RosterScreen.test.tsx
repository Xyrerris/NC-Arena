/**
 * ROADMAP.md Phase 3 exit criteria, one describe block each: search narrows the list, a
 * non-matching query shows the empty state rather than a blank screen, every sort chip
 * reorders correctly, and the selected sort survives a restart.
 *
 * The screen is rendered over a **real** `better-sqlite3` database rather than a stubbed
 * repository, so the sort and search assertions below are assertions about the SQL that
 * will run on device — not about a JS `filter` that happens to agree with it today
 * (ARCHITECTURE.md §7: sorting and filtering are the database's job).
 *
 * jest-expo runs at fontScale 2, so every render here is also a 200 % font-scale render.
 */

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react-native';
import type { ReactNode } from 'react';
import type { ScaledSize } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { err, ok, type RosterSnapshot, type RosterSource } from '@/core/common';
import { ArenaDataProvider, type RosterRepository } from '@/core/data';
import { asPlayerId, type HeadToHead, type Player, type PlayerDraft } from '@/core/model';
import {
  createStubLiveData,
  createTestDatabase,
  createTestRepository,
  type ArenaPreferences,
  type TestDatabase,
  type TestRepository,
} from '@/core/testing';

import { RosterScreen } from './RosterScreen';
import { SEARCH_DEBOUNCE_MS } from './useDebouncedValue';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));

const player = (id: string, name: string, rank: number, combatPower: number): Player => ({
  id: asPlayerId(id),
  name,
  level: 100 + rank,
  gameCode: `a${rank}`,
  rank,
  combatPower,
  score: 1000 - rank,
  hp: 5_000_000 + rank,
  atk: 1_000_000 + rank,
  def: 2_000_000 + rank,
  critBp: 500_000 + rank,
  hit: 3_000_000 + rank,
  spd: 4_000_000 + rank,
});

const record = (opponentId: string, wins: number, losses: number): HeadToHead => ({
  viewerId: asPlayerId('p-a'),
  opponentId: asPlayerId(opponentId),
  wins,
  losses,
});

/**
 * Rank, combat power and wins deliberately disagree. A fixture where they agree — the
 * deleted seed was one — passes the sort tests whether or not the sort does anything.
 */
const FIXTURE: RosterSnapshot = {
  season: 41,
  viewerId: asPlayerId('p-a'),
  players: [
    player('p-a', 'Aurel', 1, 1_000_000),
    player('p-b', 'Brann', 2, 4_000_000),
    player('p-c', 'Cinder', 3, 2_000_000),
    player('p-d', 'Dross', 4, 3_000_000),
  ],
  headToHead: [record('p-b', 5, 1), record('p-c', 9, 0)],
};

/** Enough to pass `validatePlayerDraft`; the numbers are not what any of these assert. */
const DRAFT: PlayerDraft = {
  name: 'Nyx',
  level: 400,
  gameCode: 'a984',
  combatPower: 1_500_000,
  score: 900,
  hp: 5_000_000,
  atk: 1_000_000,
  def: 2_000_000,
  critPercent: 50,
  hit: 3_000_000,
  spd: 4_000_000,
};

const sourceOf = (snapshot: RosterSnapshot): RosterSource => ({
  name: 'fixture',
  fetchRoster: async () => ok(snapshot),
});

const METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 24, left: 0, right: 0, bottom: 16 },
};

/**
 * The device's `useExpoLiveData` is replaced by the direct-`.all()` runner (ADR-0012).
 * That substitution is the whole reason the observers return `{ query, map }`, and it is
 * what lets this file assert on SQL results with no emulator in the loop.
 */
/**
 * A fresh `QueryClient` per harness, built outside the component. React Query caches per
 * client, so a shared one would let a mutation started by one test be observed by the next;
 * and a client constructed *inside* `Harness` would be a new client on every render, which
 * silently discards the state the mutation is keeping.
 */
const wrapWith = (repository: RosterRepository, useLiveData = createStubLiveData()) => {
  const client = new QueryClient();
  return function Harness({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={client}>
        <SafeAreaProvider initialMetrics={METRICS}>
          <ArenaDataProvider value={{ repository, useLiveData }}>{children}</ArenaDataProvider>
        </SafeAreaProvider>
      </QueryClientProvider>
    );
  };
};

const renderRoster = (repository: RosterRepository, useLiveData = createStubLiveData()) =>
  render(<RosterScreen />, { wrapper: wrapWith(repository, useLiveData) });

/** The order the list is actually in, read off the rendered rows. */
const renderedNames = (): string[] =>
  screen.getAllByTestId('roster-row-name').map((node) => String(node.props.children));

const renderedRanks = (): string[] =>
  screen.getAllByTestId('roster-row-rank').map((node) => String(node.props.children));

/**
 * Real timers, deliberately: the debounce is the thing under test in half these cases, and
 * a faked clock turns "did not query yet" into a statement about `advanceTimersByTime`
 * rather than about the component. The cost is 250 ms per search assertion.
 */
const type = async (text: string): Promise<void> => {
  fireEvent.changeText(screen.getByTestId('roster-search'), text);
  // Let the keystroke commit before the next one. Three `changeText` calls with no flush
  // between them open three overlapping act() scopes, and React does not recover from
  // that — the symptom is every later render in the file coming back empty.
  await waitFor(() => expect(screen.getByTestId('roster-search').props.value).toBe(text));
};

const expectNames = (expected: string[]): Promise<void> =>
  waitFor(() => expect(renderedNames()).toEqual(expected));

const pickSort = (sort: string): void => {
  fireEvent.press(screen.getByTestId(`roster-sort-${sort}`));
};

describe('RosterScreen', () => {
  let handle: TestDatabase;
  let wired: TestRepository;
  let preferences: ArenaPreferences;
  let repository: RosterRepository;

  beforeEach(async () => {
    // A debounce timer that fires after a test has torn down leaves React's act flag off,
    // and every later render in the file then commits outside act and is never flushed.
    // Restoring it per test keeps one slow test from silently breaking the rest.
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    mockPush.mockClear();
    handle = createTestDatabase();
    wired = createTestRepository(handle.db, sourceOf(FIXTURE));
    preferences = wired.preferences;
    repository = wired.repository;
    expect((await repository.refresh()).ok).toBe(true);
  });

  afterEach(async () => {
    // Let any in-flight debounce land before tearing down. A timer that fires after the
    // test has ended updates a torn-down tree outside act(), and React's renderer does not
    // recover from that — the symptom is the *next* test rendering nothing at all.
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, SEARCH_DEBOUNCE_MS * 2));
    });
    // Unmount before the database goes away: auto-cleanup runs in an outer afterEach,
    // which is *after* this one, and an unmount against a closed handle is a crash.
    await cleanup();
    handle.close();
  });

  describe('the ladder', () => {
    it('renders the whole roster in rank order, viewer included', async () => {
      await renderRoster(repository);
      expect(renderedNames()).toEqual(['Aurel', 'Brann', 'Cinder', 'Dross']);
    });

    it('labels the season from the snapshot rather than from a literal', async () => {
      await renderRoster(repository);
      expect(screen.getByTestId('roster-season')).toHaveTextContent('Season 41');
    });

    it('counts the registered players, not the rows a search left behind', async () => {
      await renderRoster(repository);
      expect(screen.getByTestId('roster-count')).toHaveTextContent('4 registered players');
      await type('ur');
      await expectNames(['Aurel']);
      expect(screen.getByTestId('roster-count')).toHaveTextContent('4 registered players');
    });

    it('shows the viewer once on top and once in the ladder (ADR-0008)', async () => {
      await renderRoster(repository);
      expect(screen.getByTestId('viewer-card')).toBeTruthy();
      const mine = within(screen.getByTestId('viewer-card'));
      expect(mine.getByText('CP 1.000.000')).toBeTruthy();
      expect(screen.getByText('1,00 M')).toBeTruthy();
      expect(renderedNames().filter((name) => name === 'Aurel')).toHaveLength(1);
    });

    it('gives your row its padded rank and score, and says all of it in one label', async () => {
      await renderRoster(repository);
      const mine = within(screen.getByTestId('viewer-card'));
      expect(mine.getByText('01')).toBeTruthy();
      expect(mine.getByText('999 pts')).toBeTruthy();
      // Both figures shrink rather than break in two at large text.
      for (const figure of ['1,00 M', 'CP 1.000.000']) {
        expect(mine.getByText(figure).props).toMatchObject({
          numberOfLines: 1,
          adjustsFontSizeToFit: true,
        });
      }
      expect(screen.getByTestId('viewer-card').props.accessibilityLabel).toBe(
        'Your avatar, Aurel, rank 1, CP 1.000.000, 1,00 M, 999 pts',
      );
    });

    it('opens your own page from your row', async () => {
      await renderRoster(repository);
      fireEvent.press(screen.getByTestId('viewer-card'));
      expect(mockPush).toHaveBeenCalledWith({
        pathname: '/player/[id]',
        params: { id: 'p-a' },
      });
    });

    it('renders the exact combat power, grouped, in every row', async () => {
      await renderRoster(repository);
      expect(screen.getByText('CP 4.000.000')).toBeTruthy();
    });

    it('navigates on the stable id rather than the name (defect 2)', async () => {
      await renderRoster(repository);
      fireEvent.press(screen.getByTestId('roster-row-p-c'));
      expect(mockPush).toHaveBeenCalledWith({
        pathname: '/player/[id]',
        params: { id: 'p-c' },
      });
    });
  });

  describe('search', () => {
    it('narrows the list to the matches', async () => {
      await renderRoster(repository);
      await type('n');
      await expectNames(['Brann', 'Cinder']);
    });

    it('matches case-insensitively', async () => {
      await renderRoster(repository);
      await type('AUR');
      await expectNames(['Aurel']);
    });

    it('does not send a query per keystroke', async () => {
      await renderRoster(repository);
      await type('B');
      await type('Br');
      await type('Bra');
      // Still the unfiltered list: nothing has settled, so nothing has reached SQL.
      expect(renderedNames()).toHaveLength(4);
      await expectNames(['Brann']);
    });

    it('shows the empty state, not a blank screen (defect 5)', async () => {
      await renderRoster(repository);
      await type('zzz');
      await waitFor(() => expect(screen.getByTestId('roster-empty')).toBeTruthy(), {
        timeout: 2000,
      });
      expect(screen.getByText('No player by that name')).toBeTruthy();
      expect(screen.queryAllByTestId('roster-row-name')).toHaveLength(0);
    });

    it('keeps the header alive while the result is empty', async () => {
      await renderRoster(repository);
      await type('zzz');
      await waitFor(() => expect(screen.getByTestId('roster-empty')).toBeTruthy());
      // The search field, the chips and your row are not among the rows, so an
      // empty result must not take them down with it. That is defect 5's real shape.
      expect(screen.getByTestId('roster-search')).toBeTruthy();
      expect(screen.getByTestId('viewer-card')).toBeTruthy();
      expect(screen.getByTestId('roster-sort-RANK')).toBeTruthy();
    });

    it('recovers when the query is cleared', async () => {
      await renderRoster(repository);
      await type('zzz');
      await waitFor(() => expect(screen.getByTestId('roster-empty')).toBeTruthy());
      await type('');
      await expectNames(['Aurel', 'Brann', 'Cinder', 'Dross']);
    });

    it('treats a LIKE wildcard as a literal character', async () => {
      await renderRoster(repository);
      await type('_');
      await waitFor(() => expect(screen.getByTestId('roster-empty')).toBeTruthy());
    });
  });

  describe('the sort chips', () => {
    // Ordering itself is proven in useRoster.test.tsx: FlashList does not re-order in the
    // jest environment, so a rendered-order assertion here would be about the recycler
    // rather than about the sort. What belongs here is the wiring — press, selection,
    // persistence — which is all this block asserts.
    it('announces the selected chip to the accessibility layer', async () => {
      await renderRoster(repository);
      expect(screen.getByTestId('roster-sort-RANK').props.accessibilityState).toMatchObject({
        selected: true,
      });

      pickSort('MY_WINS');
      await waitFor(() =>
        expect(screen.getByTestId('roster-sort-MY_WINS').props.accessibilityState).toMatchObject({
          selected: true,
        }),
      );
      expect(screen.getByTestId('roster-sort-RANK').props.accessibilityState).toMatchObject({
        selected: false,
      });
    });

    it('persists the choice, and comes back to it after a restart', async () => {
      const first = await renderRoster(repository);
      pickSort('COMBAT_POWER');
      await waitFor(() => expect(preferences.getRosterSort()).toBe('COMBAT_POWER'));
      await first.unmount();

      // A restart is a fresh repository over the same stored preferences and database.
      const restarted = wired.restart();
      await renderRoster(restarted);

      await waitFor(() =>
        expect(
          screen.getByTestId('roster-sort-COMBAT_POWER').props.accessibilityState,
        ).toMatchObject({ selected: true }),
      );
    });

    it('keeps the rank badge on absolute season rank', async () => {
      await renderRoster(repository);
      // Inherited prototype behaviour, asserted so that changing it is a decision rather
      // than a regression (ROADMAP.md Phase 3 exit criteria).
      expect(renderedRanks()).toEqual(['01', '02', '03', '04']);
    });
  });

  describe('the states the prototype does not have', () => {
    it('separates "no rows yet" from "no rows"', async () => {
      await renderRoster(repository, createStubLiveData({ loaded: false }));
      await waitFor(() => expect(screen.getByTestId('roster-loading')).toBeTruthy());
      expect(screen.queryByTestId('roster-empty')).toBeNull();
    });

    it('surfaces a query failure as a recoverable error rather than a blank list', async () => {
      const boom = new Error('the ladder is unreachable');
      await renderRoster(repository, createStubLiveData({ error: boom }));
      await waitFor(() => expect(screen.getByTestId('roster-error')).toBeTruthy());
      expect(screen.getByText('the ladder is unreachable')).toBeTruthy();
      expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
    });

    it('re-runs the source when the retry is pressed', async () => {
      let attempts = 0;
      const counting: RosterSource = {
        name: 'counting',
        fetchRoster: async () => {
          attempts += 1;
          return ok(FIXTURE);
        },
      };
      const repo = wired.restart(counting);
      await renderRoster(repo, createStubLiveData({ error: new Error('gone') }));
      await waitFor(() => expect(screen.getByTestId('roster-error')).toBeTruthy());

      fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
      await waitFor(() => expect(attempts).toBe(1));
    });

    it('reports a refresh failure without crashing', async () => {
      const failing: RosterSource = {
        name: 'failing',
        fetchRoster: async () => err(new Error('airplane mode')),
      };
      const repo = wired.restart(failing);
      await renderRoster(repo);
      await expectNames(['Aurel', 'Brann', 'Cinder', 'Dross']);

      fireEvent.press(screen.getByTestId('roster-row-p-a'));
      await waitFor(() => expect(mockPush).toHaveBeenCalledTimes(1));
      expect(screen.queryByTestId('roster-error')).toBeNull();
    });
  });
});

/**
 * ADR-0020: the roster is where a new player is started from. The control sits in the app bar
 * rather than floating over the list, and it has to be there when the list is empty, which is
 * exactly when it matters most.
 */
describe('RosterScreen — starting a new player', () => {
  let handle: TestDatabase;
  let repository: RosterRepository;

  beforeEach(async () => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    mockPush.mockClear();
    handle = createTestDatabase();
    const wired = createTestRepository(handle.db, sourceOf(FIXTURE));
    repository = wired.repository;
    expect((await repository.refresh()).ok).toBe(true);
  });

  afterEach(async () => {
    await cleanup();
    handle.close();
  });

  it('opens the new-player form from the header', async () => {
    await renderRoster(repository);

    fireEvent.press(screen.getByTestId('roster-add-player'));

    expect(mockPush).toHaveBeenCalledWith('/player/new');
  });

  it('keeps the control reachable when a search matches nothing', async () => {
    await renderRoster(repository);
    await type('Zzz');

    // The control is in the bar, so it cannot go down with the rows
    // (defect 5, ADR-0018). That has to stay true now that it carries an action.
    await waitFor(() => expect(screen.getByTestId('roster-empty')).toBeTruthy());
    expect(screen.getByTestId('roster-add-player')).toBeTruthy();
  });

  it('offers to add the first player when the ladder itself is empty', async () => {
    const empty: RosterSnapshot = {
      season: 41,
      viewerId: asPlayerId('p-a'),
      players: [],
      headToHead: [],
    };
    const bare = createTestDatabase();
    const wired = createTestRepository(bare.db, sourceOf(empty));
    expect((await wired.repository.refresh()).ok).toBe(true);

    await renderRoster(wired.repository);

    expect(screen.getByTestId('roster-empty')).toBeTruthy();
    // Two controls now: the header's, and the call to action inside the empty list. The
    // second is offered only here — "add a player" under a fruitless *search* would read
    // as "create the person you were looking for".
    expect(screen.getByTestId('roster-add-player')).toBeTruthy();
    fireEvent.press(screen.getByTestId('roster-empty-add-player'));
    expect(mockPush).toHaveBeenCalledWith('/player/new');
    bare.close();
  });
});

/**
 * ADR-0022. The roster is where you notice that your own numbers have moved, so it is where
 * the way to fix them lives — and, before an avatar has been chosen at all, where the
 * question gets asked.
 */
/**
 * The way to "You" is in the bar in every state: over an empty roster it is how a wiped phone
 * reaches its backup (ADR-0033).
 */
describe('RosterScreen — reaching "You"', () => {
  let handle: TestDatabase;

  beforeEach(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    jest.clearAllMocks();
    handle = createTestDatabase();
  });

  afterEach(async () => {
    await cleanup();
    handle.close();
  });

  it('opens it from an empty roster', async () => {
    const { repository } = createTestRepository(handle.db);
    await renderRoster(repository);
    await waitFor(() => expect(screen.getByTestId('roster-empty')).toBeTruthy());

    fireEvent.press(screen.getByRole('button', { name: 'You' }));

    expect(mockPush).toHaveBeenCalledWith('/you');
  });

  it('is already there while the roster is being read', async () => {
    const { repository } = createTestRepository(handle.db);
    await renderRoster(repository, createStubLiveData({ loaded: false }));

    expect(screen.getByTestId('roster-you')).toBeTruthy();
  });
});

describe('RosterScreen — reaching your own stats', () => {
  let handle: TestDatabase;
  let repository: RosterRepository;

  beforeEach(async () => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    mockPush.mockClear();
    handle = createTestDatabase();
    repository = createTestRepository(handle.db, sourceOf(FIXTURE)).repository;
  });

  afterEach(async () => {
    await cleanup();
    handle.close();
  });

  it('asks who you are while there is no avatar, and offers no row of your own to go with it', async () => {
    await renderRoster(repository);

    expect(screen.queryByTestId('viewer-card')).toBeNull();
    expect(screen.getByTestId('roster-viewer').props.accessibilityLabel).toBe(
      'Who are you? Choose which player is your avatar',
    );
  });

  it('offers to update your stats once an avatar has been chosen', async () => {
    expect((await repository.refresh()).ok).toBe(true);

    await renderRoster(repository);

    expect(screen.getByTestId('viewer-card')).toBeTruthy();
    expect(screen.getByTestId('roster-viewer').props.accessibilityLabel).toBe(
      'Update my stats — Aurel',
    );
  });

  it('opens the viewer screen rather than that player’s read-only page', async () => {
    expect((await repository.refresh()).ok).toBe(true);
    await renderRoster(repository);

    fireEvent.press(screen.getByTestId('roster-viewer'));

    expect(mockPush).toHaveBeenCalledWith('/me');
  });

  it('keeps the control reachable when a search matches nothing', async () => {
    await renderRoster(repository);
    await type('Zzz');

    await waitFor(() => expect(screen.getByTestId('roster-empty')).toBeTruthy());
    expect(screen.getByTestId('roster-viewer')).toBeTruthy();
  });
});

/**
 * ADR-0027. A swipe left adds a win against that player, a swipe right adds a loss.
 *
 * Every case below goes through the row's **accessibility actions** rather than through a
 * pan. That is not a workaround for a hard-to-drive gesture: the actions are a first-class
 * way to reach the same two acts — TalkBack and switch access have no swipe — so driving
 * them proves the wiring the finger also lands on. The drag itself is motion, and motion is
 * the Maestro gate's job (ARCHITECTURE.md §10).
 */
describe('RosterScreen — recording a match from a row', () => {
  let handle: TestDatabase;
  let repository: RosterRepository;

  const recordOn = (id: string, action: 'recordWin' | 'recordLoss'): void => {
    fireEvent(screen.getByTestId(`roster-row-${id}`), 'accessibilityAction', {
      nativeEvent: { actionName: action },
    });
  };

  const actionsOn = (id: string): string[] =>
    (screen.getByTestId(`roster-row-${id}`).props.accessibilityActions ?? []).map(
      (action: { name: string }) => action.name,
    );

  /**
   * The badge on one row, as it reads on screen. `exact: false`, because the row's text
   * content is the whole row — rank, name, CP and score around the record.
   */
  const badgeOn = async (id: string, expected: string): Promise<void> => {
    await waitFor(() =>
      expect(screen.getByTestId(`roster-row-${id}`)).toHaveTextContent(expected, { exact: false }),
    );
  };

  beforeEach(async () => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    mockPush.mockClear();
    handle = createTestDatabase();
    repository = createTestRepository(handle.db, sourceOf(FIXTURE)).repository;
    expect((await repository.refresh()).ok).toBe(true);
  });

  afterEach(async () => {
    await cleanup();
    handle.close();
  });

  it('adds a win, and the badge shows it without a reload', async () => {
    await renderRoster(repository);
    await badgeOn('p-b', '5W · 1L');

    recordOn('p-b', 'recordWin');

    // The roster query selects from `players`, so a write to `head_to_head` does not
    // re-run it on its own — `useRoster` re-keys the observer for exactly this reason.
    await badgeOn('p-b', '6W · 1L');
  });

  it('adds a loss', async () => {
    await renderRoster(repository);

    recordOn('p-b', 'recordLoss');

    await badgeOn('p-b', '5W · 2L');
  });

  it('counts each swipe, rather than remembering only the last one', async () => {
    await renderRoster(repository);

    recordOn('p-b', 'recordWin');
    await badgeOn('p-b', '6W · 1L');
    recordOn('p-b', 'recordWin');

    await badgeOn('p-b', '7W · 1L');
  });

  it('gives a player never fought a record, rather than leaving them blank', async () => {
    await renderRoster(repository);
    expect(screen.getByTestId('roster-row-p-d')).not.toHaveTextContent('W · ', { exact: false });

    recordOn('p-d', 'recordWin');

    await badgeOn('p-d', '1W · 0L');
  });

  it('changes nobody else', async () => {
    await renderRoster(repository);

    recordOn('p-b', 'recordWin');
    await badgeOn('p-b', '6W · 1L');

    expect(screen.getByTestId('roster-row-p-c')).toHaveTextContent('9W · 0L', { exact: false });
  });

  it('offers both actions on a row that is not you, and says so in the hint', async () => {
    await renderRoster(repository);

    expect(actionsOn('p-b')).toEqual(['recordWin', 'recordLoss']);
    expect(screen.getByTestId('roster-row-p-b').props.accessibilityHint).toBe(
      'Swipe left to add a win, right to add a loss.',
    );
  });

  it('offers neither on your own row — there is no record against yourself', async () => {
    await renderRoster(repository);

    expect(actionsOn('p-a')).toEqual([]);
    expect(screen.getByTestId('roster-row-p-a').props.accessibilityHint).toBeUndefined();
  });

  it('offers neither on any row while no avatar has been chosen', async () => {
    // A fresh install: players added by hand, nothing that says which of them is you
    // (ADR-0021), so a result has nobody to belong to. Every row has to refuse — not just
    // the one that would have been yours, because there is no such row to exclude.
    const bare = createTestDatabase();
    const wired = createTestRepository(bare.db, sourceOf(FIXTURE));
    const added = wired.repository.createPlayer(DRAFT);
    expect(added.ok).toBe(true);
    expect(wired.repository.getViewerId()).toBeNull();

    await renderRoster(wired.repository);

    expect(screen.queryByTestId('viewer-card')).toBeNull();
    expect(actionsOn(added.ok ? added.value.id : '')).toEqual([]);
    bare.close();
  });

  it('still opens the player when the row is pressed rather than swiped', async () => {
    await renderRoster(repository);

    fireEvent.press(screen.getByTestId('roster-row-p-b'));

    expect(mockPush).toHaveBeenCalledWith({ pathname: '/player/[id]', params: { id: 'p-b' } });
  });
});

/**
 * The owner's decision 2, on screen: the roster does not block during a sync, a small
 * indicator says one is running, and a failure is a recoverable banner over a ladder that
 * is still entirely readable — never a crash and never a blank screen, which is also
 * ROADMAP.md Phase 5's exit criterion.
 */
describe('RosterScreen — syncing, and saying so', () => {
  let handle: TestDatabase;
  let wired: TestRepository;

  beforeEach(async () => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    mockPush.mockClear();
    handle = createTestDatabase();
    wired = createTestRepository(handle.db, sourceOf(FIXTURE));
    expect((await wired.repository.refresh()).ok).toBe(true);
  });

  afterEach(async () => {
    await cleanup();
    handle.close();
  });

  it('syncs when the list is pulled down', async () => {
    // Until this gesture existed the only way to reach a sync was the `error` screen's
    // TRY AGAIN — and a sync failure no longer lands there, so without this the feature
    // would be unreachable.
    let attempts = 0;
    const counting: RosterSource = {
      name: 'counting',
      fetchRoster: async () => {
        attempts += 1;
        return ok(FIXTURE);
      },
    };
    await renderRoster(wired.restart(counting));

    await act(async () => {
      fireEvent(screen.getByTestId('roster-list'), 'refresh');
    });

    await waitFor(() => expect(attempts).toBe(1));
  });

  it('shows how old the ladder is', async () => {
    await renderRoster(wired.repository);

    expect(screen.getByTestId('roster-sync-status')).toHaveTextContent('Updated just now');
  });

  it('keeps every row on screen when a sync fails, and explains above them', async () => {
    const failing: RosterSource = {
      name: 'failing',
      fetchRoster: async () => err(new Error('airplane mode')),
    };
    await renderRoster(wired.restart(failing));

    await act(async () => {
      fireEvent(screen.getByTestId('roster-list'), 'refresh');
    });

    await waitFor(() => expect(screen.getByTestId('roster-sync-error')).toBeTruthy());
    expect(screen.getByTestId('roster-sync-error')).toHaveTextContent('airplane mode');
    // The exit criterion, stated as an assertion: not a crash, and not a blank screen.
    expect(screen.queryByTestId('roster-error')).toBeNull();
    await expectNames(['Aurel', 'Brann', 'Cinder', 'Dross']);
  });

  it('offers a retry on the banner that runs another sync', async () => {
    let attempts = 0;
    const flaky: RosterSource = {
      name: 'flaky',
      fetchRoster: async () => {
        attempts += 1;
        return attempts === 1 ? err(new Error('airplane mode')) : ok(FIXTURE);
      },
    };
    await renderRoster(wired.restart(flaky));

    await act(async () => {
      fireEvent(screen.getByTestId('roster-list'), 'refresh');
    });
    await waitFor(() => expect(screen.getByTestId('roster-sync-error')).toBeTruthy());

    await act(async () => {
      fireEvent.press(screen.getByTestId('roster-sync-retry'));
    });

    await waitFor(() => expect(screen.queryByTestId('roster-sync-error')).toBeNull());
    expect(attempts).toBe(2);
  });

  it('says a sync is running, without taking the ladder away', async () => {
    let land = (): void => {};
    const held = new Promise<void>((resolve) => {
      land = resolve;
    });
    const slow: RosterSource = {
      name: 'slow',
      fetchRoster: async () => {
        await held;
        return ok(FIXTURE);
      },
    };
    await renderRoster(wired.restart(slow));

    await act(async () => {
      fireEvent(screen.getByTestId('roster-list'), 'refresh');
    });

    // `waitFor`, not a bare expect: React Query notifies its observers through a batching
    // scheduler, so `isPending` reaching the tree is not guaranteed by the time the act
    // scope above returns. A bare assertion here passes alone and fails under a loaded
    // suite, which is the worst kind of red.
    await waitFor(() =>
      expect(screen.getByTestId('roster-sync-status')).toHaveTextContent('Syncing…'),
    );
    // The whole of decision 2: the rows stay exactly where they were.
    await expectNames(['Aurel', 'Brann', 'Cinder', 'Dross']);

    await act(async () => {
      land();
      await held;
    });

    await waitFor(() =>
      expect(screen.getByTestId('roster-sync-status')).toHaveTextContent('Updated just now'),
    );
  });
});

/** jest-expo runs at fontScale 2, so the layout of an ordinary phone setting has to be asked for. */
describe('RosterScreen — at the default font scale', () => {
  let handle: TestDatabase;
  let wired: TestRepository;

  beforeEach(async () => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    jest
      .spyOn(
        jest.requireActual<{ default: () => ScaledSize }>(
          'react-native/Libraries/Utilities/useWindowDimensions',
        ),
        'default',
      )
      .mockReturnValue({ width: 390, height: 844, scale: 3, fontScale: 1 });
    handle = createTestDatabase();
    wired = createTestRepository(handle.db, sourceOf(FIXTURE));
    expect((await wired.repository.refresh()).ok).toBe(true);
  });

  afterEach(async () => {
    await cleanup();
    handle.close();
    jest.restoreAllMocks();
  });

  it('says the season once, in the bar', async () => {
    await renderRoster(wired.repository);

    expect(screen.getAllByTestId('roster-season')).toHaveLength(1);
    expect(screen.getByTestId('roster-season')).toHaveTextContent('Season 41');
  });

  it('keeps a failed sync on screen with its retry', async () => {
    const failing: RosterSource = {
      name: 'failing',
      fetchRoster: async () => err(new Error('airplane mode')),
    };
    await renderRoster(wired.restart(failing));

    await act(async () => {
      fireEvent(screen.getByTestId('roster-list'), 'refresh');
    });

    await waitFor(() => expect(screen.getByTestId('roster-sync-error')).toBeTruthy());
    expect(screen.getByTestId('roster-sync-retry')).toBeTruthy();
  });
});
