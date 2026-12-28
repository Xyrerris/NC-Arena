/**
 * What the next level of a rune is worth and what its stones cost on the market (ADR-0055).
 *
 * The CP is lib9c's `CPHelper.TotalCP`, the rune's part of it: the sheet's `total_cp` plus the CP of
 * what the rune bonus adds to its stats. A rune counts only where it is equipped, and a higher bonus
 * also lifts the other equipped runes, which is not in the figure.
 */

import type { StoneLot } from '../common';
import type { RuneLevel } from './runeSheet';

/** CP of one point of a stat (`CPHelper.GetStatCP`). CRI and CDMG are worth more at higher levels. */
const cpPerPoint = (stat: string, avatarLevel: number): number => {
  switch (stat) {
    case 'HP':
      return 0.7;
    case 'ATK':
    case 'DEF':
      return 10.5;
    case 'SPD':
      return 3;
    case 'HIT':
      return 2.3;
    case 'CRI':
      return avatarLevel * 20;
    case 'CDMG':
      return avatarLevel * 3;
    default:
      return 0;
  }
};

/** A rune's CP at one level, with `bonus` (100000 is +100 %). A rune not owned is worth 0. */
export const runeCp = (level: RuneLevel | undefined, bonus: number, avatarLevel: number): number =>
  level === undefined
    ? 0
    : level.cp +
      level.stats.reduce(
        (sum, { stat, value }) => sum + (value * bonus * cpPerPoint(stat, avatarLevel)) / 100_000,
        0,
      );

export interface LotPurchase {
  readonly lots: readonly StoneLot[];
  readonly stones: number;
  readonly ncg: number;
}

/** Cheapest per stone first; at the same price, the biggest lot. */
export const byUnitPrice = (a: StoneLot, b: StoneLot): number =>
  a.price * b.quantity - b.price * a.quantity || b.quantity - a.quantity;

/**
 * A cheap set of lots holding at least `needed` stones, or null when all of them hold fewer.
 *
 * Lots are bought whole, so the cheapest per stone is not always the cheapest way. Lots are taken in
 * that order, and before each one the rest is also priced as one single lot that is enough; a lot
 * bigger than the rest can only be that last one. It is always a purchase that can be made; a cheaper
 * mix can exist. `cheapestLots` searches exactly, but over 80 lots and up to 20,000 units: here a
 * stone can have 1,200 lots and a level can ask for 48,000.
 */
export function stonePurchase(lots: readonly StoneLot[], needed: number): LotPurchase | null {
  const byPrice = [...lots].sort((a, b) => a.price - b.price);
  const biggest = lots.reduce((most, { quantity }) => Math.max(most, quantity), 0);
  const taken = new Set<StoneLot>();
  let best: { readonly lots: readonly StoneLot[]; readonly ncg: number } = {
    lots: [],
    ncg: Infinity,
  };
  let left = needed;
  let ncg = 0;
  /** The better of what is known and what is taken plus one single lot for the rest. */
  const finished = (known: typeof best): typeof best => {
    if (left > biggest) return known;
    const last = byPrice.find((lot) => lot.quantity >= left && !taken.has(lot));
    return last !== undefined && ncg + last.price < known.ncg
      ? { lots: [...taken, last], ncg: ncg + last.price }
      : known;
  };
  best = finished(best);
  for (const lot of [...lots].sort(byUnitPrice)) {
    if (ncg >= best.ncg) break;
    if (lot.quantity >= left) continue;
    taken.add(lot);
    left -= lot.quantity;
    ncg += lot.price;
    best = finished(best);
  }
  if (best.lots.length === 0) return null;

  // A lot the others make unnecessary is left out, the dearest first.
  let kept = [...best.lots];
  for (const lot of [...kept].sort((a, b) => b.price - a.price)) {
    const without = kept.filter((other) => other !== lot);
    if (without.reduce((sum, { quantity }) => sum + quantity, 0) >= needed) kept = without;
  }
  return {
    lots: kept,
    stones: kept.reduce((sum, { quantity }) => sum + quantity, 0),
    ncg: kept.reduce((sum, { price }) => sum + price, 0),
  };
}
