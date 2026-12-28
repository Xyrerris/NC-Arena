/** What the Runes screen shows, as plain values: the rows, the header and the filters (ADR-0054). */

import {
  CERTAIN_RATE,
  stonePurchase,
  pointsToNextBracket,
  runeBonusPoints,
  runeClimbs,
  runeCp,
  runeLevelBonus,
  runeNext,
  type LotPurchase,
  type Rune,
  type RuneBook,
  type RunePlace,
} from '@/core/collection';
import { statFormatter, type AvatarRunes } from '@/core/common';
import type { RuneStep } from '@/core/common/runeEnhancement';
import type { StoneOrder } from '@/core/common/stoneBuying';
import { MAX_PRODUCTS } from '@/core/common/transaction';
import { formatNcg } from '@/core/purchase';

import { runesStrings as words } from './strings';
import type { StoneOutcomes } from './useStonePrices';

export type RuneStatus = 'ALL' | 'READY' | 'OWNED' | 'MISSING';
export const STATUSES: readonly RuneStatus[] = ['ALL', 'READY', 'OWNED', 'MISSING'];
export const PLACES: readonly RunePlace[] = ['ADVENTURE', 'ARENA', 'WORLD_BOSS'];

export type RuneSort = 'GRADE' | 'CP' | 'BONUS';
export const SORTS: readonly RuneSort[] = ['CP', 'BONUS', 'GRADE'];

export interface RuneFilters {
  readonly status: RuneStatus;
  readonly grade: number | null;
  readonly stat: string | null;
  readonly place: RunePlace | null;
  /** Only the runes with stones to buy at a known price. */
  readonly toBuy: boolean;
}
export const NO_FILTERS: RuneFilters = {
  status: 'ALL',
  grade: null,
  stat: null,
  place: null,
  toBuy: false,
};

/** One figure: now, and at the next level where there is one and it differs. */
export interface RuneFigureUi {
  readonly label: string;
  readonly value: string;
  readonly next: string | null;
}

export interface RuneRowUi {
  readonly id: number;
  readonly name: string;
  readonly grade: number;
  readonly owned: boolean;
  readonly ready: boolean;
  /** Something was paid for it that these figures do not have yet: nothing more is offered. */
  readonly settling: boolean;
  readonly stats: ReadonlySet<string>;
  readonly places: readonly RunePlace[];
  readonly levelText: string;
  readonly facts: string;
  readonly figures: readonly RuneFigureUi[];
  readonly costText: string | null;
  readonly verdict: string;
  readonly gainText: string | null;
  /** What the level costs on the market; null before a reading and for a finished rune. */
  readonly priceText: string | null;
  /** One level, two and so on, as far as can be paid now and is certain to succeed. */
  readonly steps: readonly RuneStep[];
  /** The stones to buy, when they are all that the next level is missing. */
  readonly order: StoneOrder | null;
  /** There are stones to buy, and enough of them on sale. */
  readonly toBuy: boolean;
  readonly worthText: string | null;
  /** CP and bonus per NCG; null when the cost is unknown or the level cannot be reached. */
  readonly gains: { readonly CP: number; readonly BONUS: number };
  readonly worth: { readonly CP: number; readonly BONUS: number } | null;
  readonly a11y: string;
}

export interface RunesUi {
  readonly rows: readonly RuneRowUi[];
  readonly owned: number;
  readonly ready: number;
  readonly bonusText: string;
  readonly bracketText: string;
  /** Owned runes the sheets do not have: their levels are missing from the bonus. */
  readonly unknown: number;
}

/** `769441` -> `"769,441%"`: 100000 is +100 %, so there are three decimals, in whole numbers. */
export const bonusPercent = (bonus: number): string => {
  const fraction = String(bonus % 1000)
    .padStart(3, '0')
    .replace(/0+$/, '');
  const whole = statFormatter.exact(Math.floor(bonus / 1000));
  return `${whole}${fraction === '' ? '' : `,${fraction}`}%`;
};

/** A skill's value is an amount for some skills and a small ratio for others. */
const skillValue = (value: number): string => {
  const size = Math.abs(value);
  const text = Number.isInteger(size) ? statFormatter.exact(size) : String(size).replace('.', ',');
  return value < 0 ? `-${text}` : text;
};

const figuresOf = (rune: Rune, level: number): readonly RuneFigureUi[] => {
  // A missing rune shows what its first level gives: there is no "now" to compare.
  const now = rune.levels[Math.max(level, 1) - 1];
  const next = level === 0 ? undefined : rune.levels[level];
  if (now === undefined) return [];
  const figure = (label: string, value: string, after: string | undefined): RuneFigureUi => ({
    label,
    value,
    next: after === undefined || after === value ? null : after,
  });
  const exact = (value: number | undefined): string | undefined =>
    value === undefined ? undefined : statFormatter.exact(value);

  const figures = [figure(words.cp, statFormatter.exact(now.cp), exact(next?.cp))];
  for (const { stat, value } of now.stats) {
    const after = next?.stats.find((other) => other.stat === stat)?.value;
    figures.push(figure(stat, statFormatter.exact(value), exact(after)));
  }
  if (now.skill !== null) {
    const { chance, cooldown, value } = now.skill;
    const after = next?.skill ?? undefined;
    const percent = (n: number): string => `${n}%`;
    figures.push(
      figure(words.skillChance, percent(chance), after && percent(after.chance)),
      figure(words.skillCooldown, String(cooldown), after && String(after.cooldown)),
    );
    // Some skills are an effect with no amount: the sheet writes 0 at every level.
    if (value !== 0) {
      figures.push(figure(words.skillValue, skillValue(value), after && skillValue(after.value)));
    }
  }
  return figures;
};

const sameAccount = (a: string, b: string): boolean =>
  a.toLowerCase().replace(/^0x/, '') === b.toLowerCase().replace(/^0x/, '');

interface PriceUi {
  /** What to buy, or null when nothing is missing or it cannot be had. */
  readonly purchase: LotPurchase | null;
  readonly text: string;
  readonly toBuy: boolean;
  /** NCG in all, or null when the stones cannot be had. */
  readonly ncg: number | null;
}

/** What the next level costs in NCG: the stones that are missing, in whole lots, and its own fee. */
const priceOf = (
  rune: Rune,
  cost: { readonly stones: number; readonly ncg: number },
  held: AvatarRunes,
  outcomes: StoneOutcomes,
): PriceUi => {
  const exact = statFormatter.exact;
  const missing = cost.stones - (held.stones.get(rune.ticker) ?? 0);
  if (missing <= 0) {
    return {
      text: cost.ncg === 0 ? words.nothingToBuy : words.onlyLevelCost(exact(cost.ncg)),
      purchase: null,
      toBuy: false,
      ncg: cost.ncg,
    };
  }
  const outcome = outcomes.get(rune.ticker);
  if (outcome?.kind !== 'ready')
    return { text: words.priceUnread, purchase: null, toBuy: false, ncg: null };
  // A purchase from the buyer's own account is refused.
  const lots = outcome.listings.filter(
    (lot) => !sameAccount(lot.sellerAgentAddress, held.agentAddress),
  );
  const purchase = stonePurchase(lots, missing);
  if (purchase === null) {
    const onSale = lots.reduce((sum, lot) => sum + lot.quantity, 0);
    return {
      text: onSale === 0 ? words.noneOnSale : words.notEnoughOnSale(exact(onSale)),
      purchase: null,
      toBuy: false,
      ncg: null,
    };
  }
  const ncg = purchase.ncg + cost.ncg;
  return {
    ncg,
    purchase,
    toBuy: true,
    text: [
      words.toBuy(exact(purchase.stones), purchase.lots.length, formatNcg(purchase.ncg)),
      cost.ncg === 0 ? null : words.total(formatNcg(ncg)),
      ncg > held.ncg ? words.overBalance : null,
    ]
      .filter((part) => part !== null)
      .join(' · '),
  };
};

/** The CP a rune gives more after `levels` more, each time with the rune bonus of that moment. */
const cpGainOf = (
  rune: Rune,
  held: AvatarRunes,
  levels: number,
  bonusNow: number,
  bonusThen: number,
): number => {
  const level = held.levels.get(rune.id) ?? 0;
  return Math.floor(
    runeCp(rune.levels[level + levels - 1], bonusThen, held.avatarLevel) -
      runeCp(rune.levels[level - 1], bonusNow, held.avatarLevel),
  );
};

/** The rows, with nothing to pay on those whose last payment has not been read yet. */
export const holdUnsettled = (
  rows: readonly RuneRowUi[],
  unsettled: Pick<ReadonlyMap<number, unknown>, 'has' | 'size'>,
): readonly RuneRowUi[] =>
  unsettled.size === 0
    ? rows
    : rows.map((row) =>
        unsettled.has(row.id)
          ? {
              ...row,
              settling: true,
              steps: [],
              order: null,
              verdict: words.settling,
              a11y: `${row.name}, ${words.settling}`,
            }
          : row,
      );

/** What climbing `levels` levels of a rune gives. */
export function climbGain(
  book: RuneBook,
  held: AvatarRunes,
  runeId: number,
  levels: number,
): string | null {
  const rune = book.runes.find((each) => each.id === runeId);
  if (rune === undefined) return null;
  const points = runeBonusPoints(book.runes, held.levels);
  const now = runeLevelBonus(book.bonus, points);
  const then = runeLevelBonus(book.bonus, points + rune.bonusCoef * levels);
  const cp = words.cpGain(statFormatter.exact(cpGainOf(rune, held, levels, now, then)));
  return then === now ? cp : `${cp} · ${words.climbBonus(bonusPercent(then - now))}`;
}

const toRow = (
  rune: Rune,
  held: AvatarRunes,
  bonus: { readonly now: number; readonly next: number },
  outcomes: StoneOutcomes | null,
): RuneRowUi => {
  const gain = bonus.next - bonus.now;
  const level = held.levels.get(rune.id) ?? 0;
  const next = runeNext(rune, level, held);
  const ready = next.kind === 'COST' && next.short.length === 0;
  const steps = runeClimbs(rune, level, held).map((cost, index) => ({
    runeId: rune.id,
    ticker: rune.ticker,
    from: level,
    levels: index + 1,
    ...cost,
  }));
  const figures = figuresOf(rune, level);
  const facts = words.facts(rune.grade, rune.kind, rune.places);
  const levelText = level === 0 ? words.missing : words.level(level, rune.levels.length);

  let costText: string | null = null;
  if (next.kind === 'COST') {
    const { stones, crystal, ncg } = next.cost;
    const own = statFormatter.exact(held.stones.get(rune.ticker) ?? 0);
    const parts = [words.stones(own, statFormatter.exact(stones))];
    if (crystal > 0) parts.push(words.crystal(statFormatter.exact(crystal)));
    if (ncg > 0) parts.push(words.ncg(statFormatter.exact(ncg)));
    costText = words.cost(level + 1, parts);
  }
  const verdict =
    next.kind === 'MAX'
      ? words.isMax
      : next.kind === 'NO_COST'
        ? words.noCost
        : ready
          ? steps.length === 0
            ? words.isReady
            : words.canReach(level + steps.length)
          : words.isShort(next.short);
  const cpGain = cpGainOf(rune, held, 1, bonus.now, bonus.next);
  const gainText =
    next.kind === 'MAX'
      ? null
      : [
          words.cpGain(statFormatter.exact(cpGain)),
          gain === 0 ? null : words.gain(bonusPercent(gain)),
        ]
          .filter((part) => part !== null)
          .join(' · ');

  const price =
    outcomes === null || next.kind !== 'COST' ? null : priceOf(rune, next.cost, held, outcomes);
  // Crystal has no price in NCG: a level it blocks is not ranked as if it were only a matter of NCG.
  const ncg =
    price === null || next.kind !== 'COST' || next.short.includes('CRYSTAL') ? null : price.ncg;
  const perNcg = (value: number, cost: number): number =>
    cost > 0 ? value / cost : value > 0 ? Infinity : 0;
  const worth = ncg === null ? null : { CP: perNcg(cpGain, ncg), BONUS: perNcg(gain, ncg) };
  const worthText =
    ncg === null || ncg === 0
      ? null
      : words.perNcg(
          statFormatter.exact(Math.floor(cpGain / ncg)),
          bonusPercent(Math.floor((gain * 100) / ncg)),
        );

  return {
    id: rune.id,
    name: rune.name,
    grade: rune.grade,
    owned: level > 0,
    ready,
    settling: false,
    stats: new Set(rune.levels.flatMap((each) => each.stats.map(({ stat }) => stat))),
    places: rune.places,
    levelText,
    facts,
    figures,
    costText,
    verdict,
    gainText,
    steps,
    order:
      price?.purchase != null &&
      price.ncg !== null &&
      price.ncg <= held.ncg &&
      next.kind === 'COST' &&
      next.short.every((what) => what === 'STONES') &&
      next.cost.rate === CERTAIN_RATE
        ? {
            runeId: rune.id,
            runeName: rune.name,
            ticker: rune.ticker,
            from: level,
            held: held.stones.get(rune.ticker) ?? 0,
            lots: price.purchase.lots.slice(0, MAX_PRODUCTS),
            later: Math.max(0, price.purchase.lots.length - MAX_PRODUCTS),
          }
        : null,
    priceText: price?.text ?? null,
    toBuy: price?.toBuy ?? false,
    worthText,
    worth,
    // Only what can be reached is told apart by its gain; the rest keeps its order.
    gains: worth === null ? { CP: 0, BONUS: 0 } : { CP: cpGain, BONUS: gain },
    a11y: [
      rune.name,
      levelText,
      facts,
      ...figures.map(
        ({ label, value, next: after }) =>
          `${label} ${value}${after === null ? '' : `${words.arrowA11y}${after}`}`,
      ),
      costText,
      verdict,
      gainText,
      price?.text ?? null,
      worthText,
    ]
      .filter((part) => part !== null)
      .join(', '),
  };
};

/** `outcomes` is what the market answered, or null when it was never asked. */
export function toRunesUi(
  book: RuneBook,
  held: AvatarRunes,
  outcomes: StoneOutcomes | null = null,
): RunesUi {
  const points = runeBonusPoints(book.runes, held.levels);
  const bonus = runeLevelBonus(book.bonus, points);
  const bracket = pointsToNextBracket(book.bonus, points);
  const rows = book.runes
    .map((rune) =>
      toRow(
        rune,
        held,
        { now: bonus, next: runeLevelBonus(book.bonus, points + rune.bonusCoef) },
        outcomes,
      ),
    )
    .sort((a, b) => b.grade - a.grade || a.id - b.id);
  const known = new Set(book.runes.map((rune) => rune.id));
  const pointsText = statFormatter.exact(points);
  return {
    rows,
    owned: rows.filter((row) => row.owned).length,
    ready: rows.filter((row) => row.ready).length,
    bonusText: words.bonus(bonusPercent(bonus)),
    bracketText:
      bracket === null
        ? words.bracketDone(pointsText)
        : words.bracket(pointsText, statFormatter.exact(bracket.left), bracket.last),
    unknown: [...held.levels.keys()].filter((id) => !known.has(id)).length,
  };
}

/**
 * Best worth first. What costs nothing is ahead of everything, the biggest gain first; what has no
 * known cost comes last, in the order it came in (by grade).
 */
export const sortRunes = (rows: readonly RuneRowUi[], sort: RuneSort): readonly RuneRowUi[] => {
  if (sort === 'GRADE') return rows;
  const value = (row: RuneRowUi): number => row.worth?.[sort] ?? -1;
  return [...rows].sort((a, b) => {
    const [x, y] = [value(a), value(b)];
    return x === y ? b.gains[sort] - a.gains[sort] || b.grade - a.grade || a.id - b.id : y - x;
  });
};

export const filterRunes = (
  rows: readonly RuneRowUi[],
  { status, grade, stat, place, toBuy }: RuneFilters,
): readonly RuneRowUi[] =>
  rows.filter(
    (row) =>
      (status === 'ALL' || (status === 'READY' ? row.ready : row.owned === (status === 'OWNED'))) &&
      (!toBuy || row.toBuy) &&
      (grade === null || row.grade === grade) &&
      (stat === null || row.stats.has(stat)) &&
      (place === null || row.places.includes(place)),
  );

/** What the folded filter bar says is in use. */
export const filtersSummary = ({ status, grade, stat, place, toBuy }: RuneFilters): string => {
  const parts = [
    toBuy ? words.toBuyOnly : null,
    status === 'ALL' ? null : words.status[status],
    grade === null ? null : words.grade(grade),
    stat,
    place === null ? null : words.place(place),
  ].filter((part) => part !== null);
  return parts.length === 0 ? words.filtersNone : parts.join(' · ');
};
