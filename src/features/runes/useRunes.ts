/**
 * Reads the rune sheets and the avatar's runes for the Runes screen (ADR-0054).
 *
 * The library keeps the sheets for the run, and the parsed book is kept beside them: the screen is
 * mounted again at every change of section, and the options alone are 12,750 rows.
 */

import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';

import { parseRuneSheets, type RuneBook } from '@/core/collection';
import type { AvatarRunes, RuneSheets } from '@/core/common';
import { useArenaData } from '@/core/data';
import type { ViewerAvatar } from '@/core/model';

import { settlingOf, type Settling } from './settling';

export type RunesFailure = 'OFFLINE' | 'FAILED' | 'NO_STATE' | 'MALFORMED' | 'NO_AVATAR';

export interface RunesState {
  /** The last complete reading, kept while another runs or after one fails. */
  readonly data: { readonly book: RuneBook; readonly held: AvatarRunes } | null;
  readonly failure: RunesFailure | null;
  readonly running: boolean;
}

/** Between two readings while a confirmed payment is not in them; a block takes about eight seconds. */
const AGAIN_MS = 3_000;

const books = new WeakMap<RuneSheets, RuneBook>();
const bookOf = (sheets: RuneSheets): RuneBook => {
  const kept = books.get(sheets) ?? parseRuneSheets(sheets);
  books.set(sheets, kept);
  return kept;
};

/** Mount it with a `key` per avatar: a reading belongs to the one it was made for. */
export const useRunes = (
  avatar: ViewerAvatar,
): RunesState & {
  readonly refresh: () => void;
  readonly settling: Settling;
  /** The runes whose last payment is not in `data` yet. */
  readonly unsettled: ReadonlyMap<number, unknown>;
} => {
  const { runeSheets, runes } = useArenaData();
  if (runeSheets === undefined || runes === undefined) {
    throw new Error(
      'The Runes screen needs `runeSheets` and `runes` on ArenaData. The route layer supplies them ' +
        'in src/app/_layout.tsx, and in a test they are part of the provider value.',
    );
  }
  const [state, setState] = useState<RunesState>({ data: null, failure: null, running: true });
  const [attempt, setAttempt] = useState(0);
  const { planet, address } = avatar;
  const settling = settlingOf(runes, avatar);
  const unsettled = useSyncExternalStore(settling.subscribe, settling.get);

  useEffect(() => {
    let current = true;
    const read = async (): Promise<RunesState['data'] | RunesFailure> => {
      const sheets = await runeSheets.load(planet);
      if (!sheets.ok) return sheets.error.reason;
      let book: RuneBook;
      try {
        book = bookOf(sheets.value);
      } catch {
        return 'MALFORMED';
      }
      const tickers = book.runes.map((rune) => rune.ticker);
      const held = await runes.readRunes({ planet, address }, tickers);
      if (!held.ok) return held.error.reason;
      return held.value === null ? 'NO_AVATAR' : { book, held: held.value };
    };
    void read().then((answer) => {
      if (!current) return;
      if (typeof answer !== 'string' && answer !== null) settling.read(answer.held, Date.now());
      setState((before) =>
        typeof answer === 'string'
          ? { data: before.data, failure: answer, running: false }
          : { data: answer, failure: null, running: false },
      );
    });
    return () => {
      current = false;
    };
  }, [runeSheets, runes, planet, address, attempt, settling]);

  // Reads again, without a word, until what was paid for is there.
  const waiting = [...unsettled.values()].some((entry) => entry !== null);
  useEffect(() => {
    if (!waiting) return;
    const timer = setTimeout(() => setAttempt((n) => n + 1), AGAIN_MS);
    return () => clearTimeout(timer);
  }, [waiting, state]);

  const refresh = useCallback(() => {
    setState((before) => ({ ...before, failure: null, running: true }));
    setAttempt((n) => n + 1);
  }, []);
  return { ...state, refresh, settling, unsettled };
};
