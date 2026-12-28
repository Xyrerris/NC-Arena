/** Which lots of a stone to buy, as plain values (ADR-0060): what is on sale, for which level, and
 * how far a choice goes. */

import {
  byUnitPrice,
  climbCosts,
  runeClimbs,
  stonePurchase,
  type Rune,
  type RuneBook,
} from '@/core/collection';
import type { AvatarRunes, StoneLot } from '@/core/common';
import { orderNcg, orderStones } from '@/core/common/stoneBuying';
import { MAX_PRODUCTS } from '@/core/common/transaction';

import type { StoneOutcomes } from './useStonePrices';

const sameAccount = (a: string, b: string): boolean =>
  a.toLowerCase().replace(/^0x/, '') === b.toLowerCase().replace(/^0x/, '');

/** The lots that can be bought, or null when they were not read: one's own are refused. */
export function lotsOnSale(
  ticker: string,
  held: AvatarRunes,
  outcomes: StoneOutcomes,
): readonly StoneLot[] | null {
  const outcome = outcomes.get(ticker);
  return outcome?.kind === 'ready'
    ? outcome.listings.filter((lot) => !sameAccount(lot.sellerAgentAddress, held.agentAddress))
    : null;
}

/** What the sheet chooses from, as it was when it opened. */
export interface StoneShop {
  readonly rune: Rune;
  readonly held: AvatarRunes;
  /** Cheapest per stone first. */
  readonly lots: readonly StoneLot[];
}

export function stoneShop(
  book: RuneBook,
  held: AvatarRunes,
  outcomes: StoneOutcomes,
  runeId: number,
): StoneShop | null {
  const rune = book.runes.find((each) => each.id === runeId);
  const lots = rune === undefined ? null : lotsOnSale(rune.ticker, held, outcomes);
  return rune === undefined || lots === null
    ? null
    : { rune, held, lots: [...lots].sort(byUnitPrice) };
}

const levelOf = ({ rune, held }: StoneShop): number => held.levels.get(rune.id) ?? 0;
const ownOf = ({ rune, held }: StoneShop): number => held.stones.get(rune.ticker) ?? 0;

export interface StoneTarget {
  readonly level: number;
  readonly missing: number;
}

/** The levels that lack stones, as far as what is on sale goes. */
export function stoneTargets(shop: StoneShop): readonly StoneTarget[] {
  const onSale = orderStones(shop.lots);
  const targets: StoneTarget[] = [];
  let level = levelOf(shop);
  for (const { stones } of climbCosts(shop.rune, level)) {
    level += 1;
    const missing = stones - ownOf(shop);
    if (missing > onSale) break;
    if (missing > 0) targets.push({ level, missing });
  }
  return targets;
}

export interface Suggestion {
  readonly ids: ReadonlySet<string>;
  /** Lots the level needs beyond what one payment holds. */
  readonly later: number;
}

export function suggestLots(shop: StoneShop, target: StoneTarget | undefined): Suggestion {
  const lots = target === undefined ? [] : (stonePurchase(shop.lots, target.missing)?.lots ?? []);
  return {
    ids: new Set(lots.slice(0, MAX_PRODUCTS).map((lot) => lot.productId)),
    later: Math.max(0, lots.length - MAX_PRODUCTS),
  };
}

export interface StoneReach {
  readonly stones: number;
  readonly next: number;
  /** The level the stones are enough for. */
  readonly enough: number;
  /** The level that can also be paid, with the NCG the lots leave. */
  readonly payable: number;
}

export function reachWith(shop: StoneShop, lots: readonly StoneLot[]): StoneReach {
  const { rune, held } = shop;
  const level = levelOf(shop);
  const stones = ownOf(shop) + orderStones(lots);
  let enough = level;
  for (const cost of climbCosts(rune, level)) {
    if (cost.stones > stones) break;
    enough += 1;
  }
  const then = {
    stones: new Map([[rune.ticker, stones]]),
    crystal: held.crystal,
    ncg: held.ncg - orderNcg(lots),
  };
  return {
    stones,
    next: level + 1,
    enough,
    payable: level + runeClimbs(rune, level, then).length,
  };
}
