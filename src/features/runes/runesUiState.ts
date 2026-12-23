/** What the Runes screen shows, as plain values: the rows, the header and the filters (ADR-0054). */

import {
  pointsToNextBracket,
  runeBonusPoints,
  runeLevelBonus,
  runeNext,
  type Rune,
  type RuneBook,
  type RunePlace,
} from '@/core/collection';
import { statFormatter, type AvatarRunes } from '@/core/common';

import { runesStrings as words } from './strings';

export type RuneStatus = 'ALL' | 'READY' | 'OWNED' | 'MISSING';
export const STATUSES: readonly RuneStatus[] = ['ALL', 'READY', 'OWNED', 'MISSING'];
export const PLACES: readonly RunePlace[] = ['ADVENTURE', 'ARENA', 'WORLD_BOSS'];

export interface RuneFilters {
  readonly status: RuneStatus;
  readonly grade: number | null;
  readonly stat: string | null;
  readonly place: RunePlace | null;
}
export const NO_FILTERS: RuneFilters = { status: 'ALL', grade: null, stat: null, place: null };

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
  readonly stats: ReadonlySet<string>;
  readonly places: readonly RunePlace[];
  readonly levelText: string;
  readonly facts: string;
  readonly figures: readonly RuneFigureUi[];
  readonly costText: string | null;
  readonly verdict: string;
  readonly gainText: string | null;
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

const toRow = (rune: Rune, held: AvatarRunes, gain: number): RuneRowUi => {
  const level = held.levels.get(rune.id) ?? 0;
  const next = runeNext(rune, level, held);
  const ready = next.kind === 'COST' && next.short.length === 0;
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
          ? words.isReady
          : words.isShort(next.short);
  const gainText = next.kind === 'MAX' || gain === 0 ? null : words.gain(bonusPercent(gain));

  return {
    id: rune.id,
    name: rune.name,
    grade: rune.grade,
    owned: level > 0,
    ready,
    stats: new Set(rune.levels.flatMap((each) => each.stats.map(({ stat }) => stat))),
    places: rune.places,
    levelText,
    facts,
    figures,
    costText,
    verdict,
    gainText,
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
    ]
      .filter((part) => part !== null)
      .join(', '),
  };
};

export function toRunesUi(book: RuneBook, held: AvatarRunes): RunesUi {
  const points = runeBonusPoints(book.runes, held.levels);
  const bonus = runeLevelBonus(book.bonus, points);
  const bracket = pointsToNextBracket(book.bonus, points);
  const rows = book.runes
    .map((rune) => toRow(rune, held, runeLevelBonus(book.bonus, points + rune.bonusCoef) - bonus))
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

export const filterRunes = (
  rows: readonly RuneRowUi[],
  { status, grade, stat, place }: RuneFilters,
): readonly RuneRowUi[] =>
  rows.filter(
    (row) =>
      (status === 'ALL' || (status === 'READY' ? row.ready : row.owned === (status === 'OWNED'))) &&
      (grade === null || row.grade === grade) &&
      (stat === null || row.stats.has(stat)) &&
      (place === null || row.places.includes(place)),
  );

/** What the folded filter bar says is in use. */
export const filtersSummary = ({ status, grade, stat, place }: RuneFilters): string => {
  const parts = [
    status === 'ALL' ? null : words.status[status],
    grade === null ? null : words.grade(grade),
    stat,
    place === null ? null : words.place(place),
  ].filter((part) => part !== null);
  return parts.length === 0 ? words.filtersNone : parts.join(' · ');
};
