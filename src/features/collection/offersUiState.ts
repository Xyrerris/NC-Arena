/**
 * The offers view's view-models: plain values, so which pieces are searched, how an offer reads and
 * what the progress says are testable without rendering.
 *
 * What a missing piece is and which offer is best is `core/collection`'s (`missingPieces`,
 * `bestOffers`); where a piece is sold is `marketPieceFor`'s. This file only joins them and words
 * the result.
 */

import {
  missingAfterRaising,
  requirementKey,
  type Collection,
  type EquipmentCatalog,
  type MissingPiece,
  type Offer,
  type OtherItemCatalog,
  type Verdict,
} from '@/core/collection';
import { statFormatter, type Holdings } from '@/core/common';
import { formatNcg, type BalanceState, purchaseStrings, shortSeller } from '@/core/purchase';

import { askingPrice, marketPieceFor, pieceAsListed, type MarketPiece } from './marketUiState';
import { balanceMessage } from './purchaseCardState';
import { collectionStrings as words } from './strings';

const NO_HOLDINGS: Holdings = { equipment: [], stackable: new Map() };
const NO_OTHERS: OtherItemCatalog = new Map();

/** The sheet's collections whose ids are in a comma-separated list, in the sheet's order. */
export const collectionsById = (
  sheet: readonly Collection[],
  idList: string,
): readonly Collection[] => {
  const ids = new Set(idList === '' ? [] : idList.split(',').map(Number));
  return sheet.filter((collection) => ids.has(collection.id));
};

/** A missing piece the market can be asked about, with how it is sold. */
export interface OfferTarget {
  readonly missing: MissingPiece;
  readonly piece: MarketPiece;
  /**
   * Set for a piece the avatar already covers by raising what it holds: the pieces and levels it
   * would raise. The market is read for it only to find something cheaper than that raise.
   */
  readonly raisedFrom?: readonly { readonly fromLevel: number; readonly count: number }[];
}

export interface OfferTargets {
  readonly targets: readonly OfferTarget[];
  /** Missing pieces with no market to look in (an item in no sheet, or one that is not sold). */
  readonly unsearchable: number;
  /** Pieces the avatar holds below a target and can raise, so they are not looked for on the market. */
  readonly toRaise: number;
}

/**
 * The pieces to read the market for: what the given collections still ask for that the avatar does
 * not hold, split into those with a route and those without. Without a reading of the inventory
 * (`holdings` null) nothing is known to be held, so every piece counts as missing.
 */
export const offerTargets = (
  collections: readonly Collection[],
  holdings: Holdings | null,
  catalog: EquipmentCatalog,
  others: OtherItemCatalog = NO_OTHERS,
  /** Also look for a piece the bag can raise, to offer one that costs less than the raise. */
  compareRaised = false,
): OfferTargets => {
  const targets: OfferTarget[] = [];
  let unsearchable = 0;
  const left = missingAfterRaising(collections, holdings ?? NO_HOLDINGS);
  for (const missing of left.missing) {
    const piece = marketPieceFor(missing.requirement, catalog, others);
    if (piece === null || piece.route.kind !== 'route') {
      unsearchable += 1;
      continue;
    }
    targets.push({ missing, piece });
  }
  if (compareRaised) {
    const covered = new Map<
      string,
      {
        requirement: Collection['requirements'][number];
        from: { fromLevel: number; count: number }[];
      }
    >();
    for (const held of left.raised) {
      const key = requirementKey(held.requirement);
      const entry = covered.get(key) ?? { requirement: held.requirement, from: [] };
      entry.from.push({ fromLevel: held.fromLevel, count: held.count });
      covered.set(key, entry);
    }
    for (const [key, { requirement, from }] of covered) {
      const piece = marketPieceFor(requirement, catalog, others);
      // A piece with no market just stays raised: nothing to compare, and nothing to count as lost.
      if (piece === null || piece.route.kind !== 'route') continue;
      targets.push({
        missing: {
          key,
          requirement,
          need: from.reduce((sum, one) => sum + one.count, 0),
          collectionIds: collections
            .filter((c) => c.requirements.some((r) => requirementKey(r) === key))
            .map((c) => c.id),
        },
        piece,
        raisedFrom: from,
      });
    }
  }
  return {
    targets,
    unsearchable,
    toRaise: left.raised.reduce((sum, piece) => sum + piece.count, 0),
  };
};

const VERDICT_WORDS: Readonly<Record<Verdict, string>> = {
  good: words.offersVerdictGood,
  fair: words.offersVerdictFair,
  dear: words.offersVerdictDear,
};

export interface OfferRowUi {
  readonly key: string;
  readonly title: string;
  readonly price: string;
  readonly detail: string;
  readonly a11y: string;
}

/**
 * One offer as a row. A piece bought singly shows the listing's asking price; a counted piece
 * (several units, from one lot or more) shows what all of it costs, since that is what is paid.
 */
export const toOfferRow = (offer: Offer, target: MarketPiece): OfferRowUi => {
  const first = offer.picks[0];
  // What is bought, at the level it is sold at: a raised piece is not yet the target's level.
  const piece = pieceAsListed(target, first);
  const counted = offer.need > 1 || offer.picks.length > 1;
  // Raised or not is a matter of the level, not of the price: up to +3 raising costs nothing, and
  // such a piece must still say which level it is bought for.
  const raised = offer.fromLevel !== null;
  // A raised piece shows the purchase price and, apart, what raising it to the target adds: the
  // total alone would hide what is actually paid on the market.
  const price = raised
    ? words.offersPriceRaised(
        formatNcg(offer.price),
        formatNcg(offer.upgradeNcg),
        offer.requirement.level,
      )
    : counted || first === undefined
      ? words.offersTotal(formatNcg(offer.price))
      : askingPrice(first);

  const parts: string[] = [];
  if (offer.verdict !== null) parts.push(VERDICT_WORDS[offer.verdict]);
  const saving = savingOf(offer);
  if (saving !== null && saving > 0) parts.push(words.offersSavingLine(formatNcg(saving)));
  parts.push(words.offersHelps(offer.collectionIds.length));
  if (raised && offer.fromLevel !== null) parts.push(words.offersBoughtAs(offer.fromLevel));
  if (offer.saves !== null) parts.push(words.offersSaves(formatNcg(offer.saves)));
  if (counted) {
    parts.push(words.offersUnits(statFormatter.exact(offer.units), offer.picks.length));
  }
  if (offer.combatPoint > 0)
    parts.push(purchaseStrings.listingCp(statFormatter.exact(offer.combatPoint)));
  if (offer.picks.length === 1 && first !== undefined) {
    parts.push(purchaseStrings.listingSeller(shortSeller(first.sellerAvatarAddress)));
  }
  const detail = parts.join(' · ');
  return {
    key: offer.key,
    title: counted ? `${piece.label} · ${words.marketNeeds(offer.need)}` : piece.label,
    price,
    detail,
    a11y: `${piece.label}, ${price}, ${detail}`,
  };
};

export type OfferSort = 'price' | 'level' | 'saving';

/**
 * What the offer saves against buying a +0 and raising it from scratch: the standard price less the
 * total, in whole hundredths. Null when there is no standard to compare with.
 */
export const savingOf = (offer: Offer): number | null =>
  offer.standard === null ? null : (hundredths(offer.standard) - hundredths(offer.total)) / 100;

/** The level a piece is bought at; null for what has none (a costume, a material). */
export const offerLevel = (offer: Offer, piece: MarketPiece): number | null =>
  piece.equipment === undefined ? null : (offer.picks[0]?.level ?? null);

/** The distinct levels the offers are sold at, highest first: the choices of the level filter. */
export const offerLevels = <T extends { offer: Offer; piece: MarketPiece }>(
  rows: readonly T[],
): readonly number[] => {
  const levels = new Set<number>();
  for (const row of rows) {
    const level = offerLevel(row.offer, row.piece);
    if (level !== null) levels.add(level);
  }
  return [...levels].sort((a, b) => b - a);
};

/**
 * The rows as the person asked to see them: only one level when `level` is given, and by price
 * (the order they come in) or by level, highest first, the cheaper first within a level. What has
 * no level goes last. By saving, the biggest first and the rows with no standard last, each group
 * in the order the rows came in. `underStandard` keeps only the rows judged `good`.
 */
export const arrangeOffers = <T extends { offer: Offer; piece: MarketPiece }>(
  rows: readonly T[],
  sort: OfferSort,
  level: number | null,
  underStandard = false,
): readonly T[] => {
  const kept = rows.filter(
    (row) =>
      (level === null || offerLevel(row.offer, row.piece) === level) &&
      (!underStandard || row.offer.verdict === 'good'),
  );
  if (sort === 'price') return kept;
  if (sort === 'saving') {
    const saving = (row: T): number => savingOf(row.offer) ?? Number.NEGATIVE_INFINITY;
    return [...kept].sort((a, b) => {
      const sa = saving(a);
      const sb = saving(b);
      return sa === sb ? 0 : sb > sa ? 1 : -1;
    });
  }
  const rank = (row: T): number => offerLevel(row.offer, row.piece) ?? -1;
  return [...kept].sort((a, b) => rank(b) - rank(a) || a.offer.total - b.offer.total);
};

export interface SelectionUi {
  readonly count: number;
  /** Everything the selected offers cost, in NCG, as the sum of their asking prices. */
  readonly total: number;
  readonly title: string;
  /** Units held by counted offers, when any is selected: a count of pieces would hide them. */
  readonly units: string | null;
  readonly balanceLine: string;
  readonly afterLine: string | null;
  /** What the selected pieces still cost to raise after they are bought, when any have to be. */
  readonly raiseLine: string | null;
  /** `short` only when the balance is known and below the total. */
  readonly enough: 'yes' | 'short' | 'unknown';
}

const hundredths = (ncg: number): number => Math.round(ncg * 100);

/**
 * What the selected offers add up to and whether the account covers it. Prices are added in whole
 * hundredths so no float is summed, and a balance that is not known is never "short".
 */
export const selectionSummary = (
  selected: readonly Offer[],
  balance: BalanceState | null,
): SelectionUi => {
  const cents = selected.reduce((sum, offer) => sum + hundredths(offer.price), 0);
  const total = cents / 100;
  const raiseCents = selected.reduce((sum, offer) => sum + hundredths(offer.upgradeNcg), 0);
  const units = selected.some((offer) => offer.need > 1)
    ? words.offersBarUnits(statFormatter.exact(selected.reduce((sum, o) => sum + o.units, 0)))
    : null;

  let enough: SelectionUi['enough'] = 'unknown';
  let afterLine: string | null = null;
  if (balance?.kind === 'known') {
    const left = hundredths(balance.ncg) - cents;
    enough = left >= 0 ? 'yes' : 'short';
    afterLine =
      left >= 0
        ? words.purchaseLeft(formatNcg(left / 100))
        : words.purchaseShort(formatNcg(-left / 100));
  }
  return {
    count: selected.length,
    total,
    title: words.offersBarTitle(selected.length, formatNcg(total)),
    units,
    balanceLine: balance === null ? words.offersBarReading : balanceMessage(balance),
    afterLine,
    raiseLine: raiseCents === 0 ? null : words.offersBarRaise(formatNcg(raiseCents / 100)),
    enough,
  };
};

/** The line under the controls: what is happening, or what came out of it. */
export const offersStatus = (state: {
  readonly phase: 'idle' | 'running' | 'done' | 'stopped';
  readonly total: number;
  readonly done: number;
  readonly offers: number;
  readonly withoutOffer: number;
}): string | null => {
  switch (state.phase) {
    case 'idle':
      return null;
    case 'running':
      return words.offersReading(state.done, state.total);
    case 'stopped':
      return words.offersStopped(state.done, state.total, state.offers);
    case 'done':
      return words.offersDone(state.offers, state.withoutOffer);
  }
};
