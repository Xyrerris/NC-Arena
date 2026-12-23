/**
 * The ports behind the Runes section (ADR-0054): the rune sheets as text, and what an avatar has.
 * Both reads are complete or a failure, like the inventory's: a stone balance that did not come
 * back would show as a rune that cannot be enhanced.
 */

import type { ViewerAvatar } from '../model';
import type { Result } from './result';

/** The chain's rune sheets, unparsed. */
export interface RuneSheets {
  /** `RuneSheet`: the currency of each rune's stones. */
  readonly runeCsv: string;
  /** `RuneListSheet`: name, grade, type and where a rune is used. */
  readonly listCsv: string;
  /** `RuneOptionSheet`: what each level gives. */
  readonly optionCsv: string;
  /** `RuneCostSheet`: what each level costs. */
  readonly costCsv: string;
  /** `RuneLevelBonusSheet`: the bonus of all the levels together. */
  readonly bonusCsv: string;
}

export interface AvatarRunes {
  /** Rune id to level; a rune that is not here is not owned. */
  readonly levels: ReadonlyMap<number, number>;
  /** Ticker to how many stones the avatar holds, for every ticker asked for. */
  readonly stones: ReadonlyMap<string, number>;
  /** The account's crystal, whole. */
  readonly crystal: number;
  readonly ncg: number;
}

export type RuneFailure =
  | 'OFFLINE'
  | 'FAILED'
  /** The avatar exists but has no rune state where the game keeps it now: not "no runes". */
  | 'NO_STATE';

export interface RuneError {
  readonly reason: RuneFailure;
  readonly message: string;
}

export interface RuneSource {
  readonly name: string;
  /** `ok(null)` when the chain has no avatar at this address. */
  readRunes(
    avatar: ViewerAvatar,
    tickers: readonly string[],
  ): Promise<Result<AvatarRunes | null, RuneError>>;
}
