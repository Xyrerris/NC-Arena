/** The rows, the header and the filters of the Runes screen, as plain values. */

import { parseRuneSheets } from '@/core/collection';
import type { AvatarRunes } from '@/core/common';
import { RUNE_SHEETS } from '@/core/testing/runeFixtures';

import { NO_FILTERS, bonusPercent, filterRunes, filtersSummary, toRunesUi } from './runesUiState';

const BOOK = parseRuneSheets(RUNE_SHEETS);
const HELD: AvatarRunes = {
  levels: new Map([
    [10001, 3],
    [10051, 1],
  ]),
  stones: new Map([
    ['RUNESTONE_FENRIR1', 1],
    ['RUNESTONE_MJOLNIR', 1200],
    ['RUNESTONE_CRI', 0],
  ]),
  crystal: 5000,
  ncg: 2.5,
};
const ui = toRunesUi(BOOK, HELD);
const row = (id: number) => ui.rows.find((each) => each.id === id)!;
const ids = (filters: object) =>
  filterRunes(ui.rows, { ...NO_FILTERS, ...filters }).map((each) => each.id);

describe('toRunesUi', () => {
  it('counts, sums the bonus and lists the highest grade first', () => {
    expect(ui).toMatchObject({ owned: 2, ready: 0, unknown: 0 });
    // 3 levels at 1 and one at 500: 30000 + 502 * 46.
    expect(ui.bonusText).toBe('Rune bonus +53,092%');
    expect(ui.bracketText).toBe('503 bonus points, 1.531 before each one is worth less.');
    expect(ui.rows.map((each) => each.id)).toEqual([10051, 10035, 10001]);
  });

  it('shows what changes at the next level, and what is missing for it', () => {
    expect(row(10051).figures).toEqual([
      { label: 'CP', value: '15.742.396', next: '16.214.659' },
      { label: 'ATK', value: '1.184.221', next: '1.219.747' },
      { label: 'SPD', value: '1.102.692', next: '1.135.772' },
      { label: 'Skill chance', value: '30%', next: '32%' },
      { label: 'Skill cooldown', value: '20', next: '19' },
      { label: 'Skill value', value: '-40', next: '-0,5' },
    ]);
    expect(row(10051)).toMatchObject({
      costText: 'Level 2: 1.200 of 200 stones · 5.000 crystal · 3 NCG',
      verdict: 'Not enough NCG',
      gainText: 'Rune bonus +23% at the next level',
    });
    expect(row(10051).a11y).toContain('ATK 1.184.221 to 1.219.747');
  });

  it('shows a missing rune with what its first level gives, and a finished one with no cost', () => {
    expect(row(10035)).toMatchObject({
      owned: false,
      levelText: 'Missing',
      figures: [
        { label: 'CP', value: '70.000', next: null },
        { label: 'CRI', value: '3', next: null },
      ],
      costText: 'Level 1: 0 of 10 stones · 100 crystal',
    });
    expect(row(10001)).toMatchObject({
      levelText: 'Level 3 of 3',
      costText: null,
      gainText: null,
      verdict: 'Highest level',
    });
  });

  it('marks a level that can be paid, and counts a rune the sheets do not know', () => {
    const rich = toRunesUi(BOOK, {
      ...HELD,
      ncg: 3,
      levels: new Map([...HELD.levels, [99999, 5]]),
    });
    expect(rich).toMatchObject({ ready: 1, owned: 2, unknown: 1, bonusText: ui.bonusText });
    expect(filterRunes(rich.rows, { ...NO_FILTERS, status: 'READY' })).toHaveLength(1);
  });
});

it('writes the bonus with no rounding', () => {
  expect([769441, 100000, 50, 1234500].map(bonusPercent)).toEqual([
    '769,441%',
    '100%',
    '0,05%',
    '1.234,5%',
  ]);
});

it('filters by status, grade, stat and place, all together', () => {
  expect(ids({ status: 'MISSING' })).toEqual([10035]);
  expect(ids({ status: 'OWNED' })).toEqual([10051, 10001]);
  expect(ids({ grade: 9 })).toEqual([10051]);
  expect(ids({ stat: 'HP' })).toEqual([10001]);
  expect(ids({ place: 'ARENA' })).toEqual([10051, 10035]);
  expect(ids({ place: 'ARENA', status: 'OWNED', stat: 'HP' })).toEqual([]);
});

it('says which filters are in use', () => {
  expect(filtersSummary(NO_FILTERS)).toBe('any');
  expect(filtersSummary({ status: 'READY', grade: 9, stat: 'HP', place: 'ARENA' })).toBe(
    'Can enhance · Grade 9 · HP · Arena',
  );
});
