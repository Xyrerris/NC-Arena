/**
 * What an avatar's runes add up to, and what the next level of one takes (ADR-0054).
 *
 * The bonus is lib9c's `RuneHelper.CalculateRuneLevelBonus`: every rune's level times its
 * coefficient, summed, then paid by brackets that are worth less and less. It multiplies the stats
 * of every rune. All in whole numbers: 100000 is +100 %.
 */

import type { AvatarRunes } from '../common';
import type { Rune, RuneBonusStep, RuneCost } from './runeSheet';

/** The total the bonus is worked out from. */
export const runeBonusPoints = (
  runes: readonly Rune[],
  levels: ReadonlyMap<number, number>,
): number => runes.reduce((sum, rune) => sum + rune.bonusCoef * (levels.get(rune.id) ?? 0), 0);

/** The bonus a total gives. */
export function runeLevelBonus(steps: readonly RuneBonusStep[], points: number): number {
  let bonus = 0;
  let from = 0;
  for (const step of steps) {
    if (points <= from) break;
    bonus += (Math.min(step.upTo, points) - from) * step.perPoint;
    from = step.upTo;
  }
  return bonus;
}

/** How many points are left at today's rate, or null past the last bracket. */
export function pointsToNextBracket(
  steps: readonly RuneBonusStep[],
  points: number,
): { readonly left: number; readonly last: boolean } | null {
  const index = steps.findIndex((step) => points < step.upTo);
  const step = steps[index];
  return step === undefined ? null : { left: step.upTo - points, last: index === steps.length - 1 };
}

export type RuneShortage = 'STONES' | 'CRYSTAL' | 'NCG';

export type RuneNext =
  | { readonly kind: 'MAX' }
  /** The cost sheet has no row for the level, so nothing is said about being able to pay it. */
  | { readonly kind: 'NO_COST' }
  | {
      readonly kind: 'COST';
      readonly cost: RuneCost;
      /** What is missing; empty means the level can be paid now. */
      readonly short: readonly RuneShortage[];
    };

/** What the next level of `rune` takes; `level` 0 is a rune not owned yet. */
export function runeNext(
  rune: Rune,
  level: number,
  held: Pick<AvatarRunes, 'stones' | 'crystal' | 'ncg'>,
): RuneNext {
  if (level >= rune.levels.length) return { kind: 'MAX' };
  const target = level + 1;
  const cost = rune.costs.find((row) => row.from <= target && target <= row.to);
  if (cost === undefined) return { kind: 'NO_COST' };
  const short: RuneShortage[] = [];
  if ((held.stones.get(rune.ticker) ?? 0) < cost.stones) short.push('STONES');
  if (held.crystal < cost.crystal) short.push('CRYSTAL');
  if (held.ncg < cost.ncg) short.push('NCG');
  return { kind: 'COST', cost, short };
}

/** `RuneCostSheet`'s rate of a level that cannot be missed. */
export const CERTAIN_RATE = 10_000;

export type RuneClimb = Pick<RuneCost, 'stones' | 'crystal' | 'ncg'>;

/**
 * What climbing one level costs in all, then two, and so on, whatever is held. It stops at a level
 * that could be missed: that one would be paid without being climbed.
 */
export function* climbCosts(rune: Rune, level: number): Generator<RuneClimb> {
  let total: RuneClimb = { stones: 0, crystal: 0, ncg: 0 };
  for (let target = level + 1; target <= rune.levels.length; target += 1) {
    const cost = rune.costs.find((row) => row.from <= target && target <= row.to);
    if (cost === undefined || cost.rate !== CERTAIN_RATE) return;
    total = {
      stones: total.stones + cost.stones,
      crystal: total.crystal + cost.crystal,
      ncg: total.ncg + cost.ncg,
    };
    yield total;
  }
}

/** `climbCosts` as far as what is held pays for. */
export function runeClimbs(
  rune: Rune,
  level: number,
  held: Pick<AvatarRunes, 'stones' | 'crystal' | 'ncg'>,
): readonly RuneClimb[] {
  const own = held.stones.get(rune.ticker) ?? 0;
  const climbs: RuneClimb[] = [];
  for (const total of climbCosts(rune, level)) {
    if (total.stones > own || total.crystal > held.crystal || total.ncg > held.ncg) break;
    climbs.push(total);
  }
  return climbs;
}
