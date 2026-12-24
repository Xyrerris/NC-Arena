/**
 * Reading the chain's five rune sheets into plain values (ADR-0054).
 *
 * `RuneListSheet` says what a rune is, `RuneSheet` which currency its stones are, `RuneOptionSheet`
 * what each level gives, `RuneCostSheet` what each level costs and `RuneLevelBonusSheet` the bonus
 * the levels add up to. Like the collection sheet they are read by header, and a row that makes no
 * sense throws: a rune left out would read as one the game does not have.
 */

import type { RuneSheets } from '../common';

export type RuneKind = 'STAT' | 'SKILL';
export type RunePlace = 'ADVENTURE' | 'ARENA' | 'WORLD_BOSS';

export interface RuneStat {
  readonly stat: string;
  readonly value: number;
}

export interface RuneSkill {
  readonly chance: number;
  readonly cooldown: number;
  /** As the sheet writes it: an amount for some skills, a ratio for others. */
  readonly value: number;
}

export interface RuneLevel {
  readonly cp: number;
  readonly stats: readonly RuneStat[];
  readonly skill: RuneSkill | null;
}

/** What one level costs, for every target level from `from` to `to`. */
export interface RuneCost {
  readonly from: number;
  readonly to: number;
  readonly stones: number;
  readonly crystal: number;
  readonly ncg: number;
  /** Out of 10000. The cost is paid even when the level is missed; today every level is certain. */
  readonly rate: number;
}

export interface Rune {
  readonly id: number;
  readonly name: string;
  readonly grade: number;
  readonly kind: RuneKind;
  readonly places: readonly RunePlace[];
  /** What one level of this rune adds to the total the rune bonus is worked out from. */
  readonly bonusCoef: number;
  readonly ticker: string;
  /** What each level gives; level 1 is at index 0, and the last one is the maximum. */
  readonly levels: readonly RuneLevel[];
  readonly costs: readonly RuneCost[];
}

/** Up to a total of `upTo`, each point is worth `perPoint` (100000 is +100 %). */
export interface RuneBonusStep {
  readonly upTo: number;
  readonly perPoint: number;
}

export interface RuneBook {
  readonly runes: readonly Rune[];
  /** Sorted by `upTo`. */
  readonly bonus: readonly RuneBonusStep[];
}

/** A currency's ticker, checked because it is written into a query. */
const TICKER = /^[A-Z0-9_]+$/;

/** lib9c's `RuneUsePlace`: 1 adventure, 2 arena, 4 raid, and their sums. */
const PLACES: readonly (readonly [number, RunePlace])[] = [
  [1, 'ADVENTURE'],
  [2, 'ARENA'],
  [4, 'WORLD_BOSS'],
];

interface SheetRow {
  text(column: string): string;
  integer(column: string): number;
  number(column: string): number;
  fail(message: string): never;
}

function* rowsOf(name: string, csv: string): Generator<SheetRow> {
  const [header, ...lines] = csv.split(/\r?\n/).filter((line) => line.trim() !== '');
  if (header === undefined) throw new Error(`${name} is empty`);
  const columns = new Map(header.split(',').map((column, index) => [column.trim(), index]));

  for (const [index, line] of lines.entries()) {
    const cells = line.split(',');
    const fail = (message: string): never => {
      throw new Error(`${name} row ${index + 2}: ${message}`);
    };
    const text = (column: string): string => {
      const at = columns.get(column);
      if (at === undefined) throw new Error(`${name} has no "${column}" column`);
      return (cells[at] ?? '').trim();
    };
    const number = (column: string): number => {
      const raw = text(column);
      const value = Number(raw);
      return raw === '' || !Number.isFinite(value)
        ? fail(`${column} is not a number: "${raw}"`)
        : value;
    };
    const integer = (column: string): number => {
      const value = number(column);
      return Number.isSafeInteger(value) && value >= 0
        ? value
        : fail(`${column} is not a whole number: "${text(column)}"`);
    };
    yield { text, integer, number, fail };
  }
}

const parseTickers = (csv: string): ReadonlyMap<number, string> => {
  const tickers = new Map<number, string>();
  for (const row of rowsOf('RuneSheet', csv)) {
    const ticker = row.text('ticker');
    if (!TICKER.test(ticker)) row.fail(`"${ticker}" is not a ticker`);
    // The chain's own header calls the id column "c".
    tickers.set(row.integer('c'), ticker);
  }
  return tickers;
};

/** The chain's own header spells the third value type without its underscore. */
const STAT_COLUMNS = [
  ['stat_type_1', 'value_1', 'value_type_1'],
  ['stat_type_2', 'value_2', 'value_type_2'],
  ['stat_type_3', 'value_3', 'value_type3'],
] as const;

const parseLevels = (csv: string): ReadonlyMap<number, readonly RuneLevel[]> => {
  const byRune = new Map<number, RuneLevel[]>();
  for (const row of rowsOf('RuneOptionSheet', csv)) {
    const id = row.integer('rune_id');
    const levels = byRune.get(id) ?? [];
    byRune.set(id, levels);
    if (row.integer('level') !== levels.length + 1) {
      row.fail(`the levels of rune ${id} are not in order`);
    }
    const stats: RuneStat[] = [];
    for (const [stat, value, type] of STAT_COLUMNS) {
      const name = row.text(stat);
      if (name === '' || name === 'NONE') continue;
      // A percentage shown as an amount would be a wrong figure.
      if (row.text(type) !== 'Add') row.fail(`${stat} is not an amount`);
      stats.push({ stat: name, value: row.integer(value) });
    }
    levels.push({
      cp: row.integer('total_cp'),
      stats,
      skill:
        row.text('skillId') === ''
          ? null
          : {
              chance: row.integer('chance'),
              cooldown: row.integer('cooldown'),
              value: row.number('skill_value'),
            },
    });
  }
  return byRune;
};

const parseCosts = (csv: string): ReadonlyMap<number, readonly RuneCost[]> => {
  const byRune = new Map<number, RuneCost[]>();
  for (const row of rowsOf('RuneCostSheet', csv)) {
    const id = row.integer('id');
    const costs = byRune.get(id) ?? [];
    byRune.set(id, costs);
    costs.push({
      from: row.integer('level_start'),
      to: row.integer('level_end'),
      stones: row.integer('rune_stone_quantity'),
      crystal: row.integer('crystal_quantity'),
      ncg: row.integer('ncg_quantity'),
      rate: row.integer('level_up_success_rate'),
    });
  }
  return byRune;
};

const parseBonus = (csv: string): readonly RuneBonusStep[] =>
  [...rowsOf('RuneLevelBonusSheet', csv)]
    .map((row) => ({ upTo: row.integer('rune_level'), perPoint: row.integer('bonus') }))
    .sort((a, b) => a.upTo - b.upTo);

export function parseRuneSheets(sheets: RuneSheets): RuneBook {
  const tickers = parseTickers(sheets.runeCsv);
  const levels = parseLevels(sheets.optionCsv);
  const costs = parseCosts(sheets.costCsv);

  const runes = [...rowsOf('RuneListSheet', sheets.listCsv)].map((row): Rune => {
    const id = row.integer('id');
    const kind = row.integer('rune_type');
    const place = row.integer('use_place');
    if (kind !== 1 && kind !== 2) row.fail(`rune ${id} is of an unknown type`);
    if (place < 1 || place > 7) row.fail(`rune ${id} is used in an unknown place`);
    return {
      id,
      name: row.text('_name').replace(/\s+/g, ' '),
      grade: row.integer('grade'),
      kind: kind === 1 ? 'STAT' : 'SKILL',
      places: PLACES.filter(([bit]) => (place & bit) !== 0).map(([, name]) => name),
      bonusCoef: row.integer('bonus_coef'),
      ticker: tickers.get(id) ?? row.fail(`rune ${id} has no stone`),
      levels: levels.get(id) ?? row.fail(`rune ${id} has no levels`),
      costs: costs.get(id) ?? row.fail(`rune ${id} has no costs`),
    };
  });
  return { runes, bonus: parseBonus(sheets.bonusCsv) };
}
