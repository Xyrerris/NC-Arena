/** The rune sheets, the rune state and the arithmetic on them (ADR-0054). */

import { bytesToHex, encodeBencodex, type BencodexValue } from '../common/bencodex';
import { RUNE_SHEETS } from '../testing/runeFixtures';
import {
  pointsToNextBracket,
  runeBonusPoints,
  runeClimbs,
  runeLevelBonus,
  runeNext,
} from './runeProgress';
import { parseRuneSheets } from './runeSheet';
import { parseRuneState } from './runeState';

const { runes, bonus } = parseRuneSheets(RUNE_SHEETS);
const [fenrir, mjolnir] = runes as [(typeof runes)[number], (typeof runes)[number]];

describe('parseRuneSheets', () => {
  it('joins the sheets, with the names tidied and the tickers trimmed', () => {
    expect(runes.map((r) => [r.id, r.name, r.kind, r.ticker, r.levels.length])).toEqual([
      [10001, 'Fenrir HP Rune', 'STAT', 'RUNESTONE_FENRIR1', 3],
      [10051, 'Thor Mjolnir', 'SKILL', 'RUNESTONE_MJOLNIR', 2],
      [10035, 'CRI Rune', 'STAT', 'RUNESTONE_CRI', 1],
    ]);
    expect(runes.map((r) => r.places)).toEqual([
      ['WORLD_BOSS'],
      ['ADVENTURE', 'ARENA', 'WORLD_BOSS'],
      ['ADVENTURE', 'ARENA'],
    ]);
  });

  it('reads the stats and the skill of a level, and NONE as no stat', () => {
    expect(fenrir.levels[1]).toEqual({
      cp: 1400,
      stats: [{ stat: 'HP', value: 2000 }],
      skill: null,
    });
    expect(mjolnir.levels[1]?.skill).toEqual({ chance: 32, cooldown: 19, value: -0.5 });
  });

  it.each([
    ['a rune with no stone', { runeCsv: 'c,_name,ticker\n10001,x,RUNESTONE_A' }, /has no stone/],
    ['a ticker that is not one', { runeCsv: 'c,_name,ticker\n10001,x,A") {' }, /not a ticker/],
    ['a missing column', { bonusCsv: 'id,bonus\n1,2' }, /no "rune_level" column/],
    [
      'a level left out',
      { optionCsv: RUNE_SHEETS.optionCsv.replace('10001,2,', '10001,4,') },
      /not in order/,
    ],
    [
      'a stat that is a percentage',
      { optionCsv: RUNE_SHEETS.optionCsv.replace('HP,1000,Add', 'HP,1000,Percentage') },
      /not an amount/,
    ],
    ['a cost that is not a number', { costCsv: RUNE_SHEETS.costCsv.replace('400', 'x') }, /number/],
    [
      'an unknown place',
      { listCsv: RUNE_SHEETS.listCsv.replace('1,4,1', '1,8,1') },
      /unknown place/,
    ],
  ])('refuses %s', (_what, over, message) => {
    expect(() => parseRuneSheets({ ...RUNE_SHEETS, ...over })).toThrow(message);
  });
});

describe('parseRuneState', () => {
  const hex = (value: BencodexValue): string => bytesToHex(encodeBencodex(value));

  it('reads id and level, both written as text', () => {
    const state = hex([
      ['10001', '2'],
      ['10051', '1'],
    ]);
    expect([...parseRuneState(state)]).toEqual([
      [10001, 2],
      [10051, 1],
    ]);
  });

  it.each<[string, BencodexValue]>([
    ['a state that is not a list', 'x'],
    ['an entry with a field more', [['10001', '2', '3']]],
    ['a level that is not text', [['10001', 2n]]],
    [
      'a rune listed twice',
      [
        ['10001', '2'],
        ['10001', '3'],
      ],
    ],
  ])('refuses %s', (_what, value) => {
    expect(() => parseRuneState(hex(value))).toThrow();
  });
});

describe('the rune bonus', () => {
  it('sums each level times its coefficient', () => {
    expect(
      runeBonusPoints(
        runes,
        new Map([
          [10001, 3],
          [10051, 2],
        ]),
      ),
    ).toBe(1003);
  });

  it('pays the brackets up to the total, and nothing past the last', () => {
    expect(runeLevelBonus(bonus, 0)).toBe(0);
    expect(runeLevelBonus(bonus, 1)).toBe(30000);
    expect(runeLevelBonus(bonus, 1003)).toBe(30000 + 1002 * 46);
    expect(runeLevelBonus(bonus, 2035)).toBe(30000 + 2033 * 46 + 34);
    expect(runeLevelBonus(bonus, 9999)).toBe(runeLevelBonus(bonus, 4068));
  });

  // The chain's own brackets and the owner's total on 2026-12-23, as worked out by hand then.
  it('gives the bonus of a real avatar', () => {
    const chain = [
      [1, 30000],
      [2034, 46],
      [4068, 34],
      [8137, 21],
      [16275, 16],
      [32550, 9],
      [65100, 5],
      [130200, 5],
    ].map(([upTo, perPoint]) => ({ upTo: upTo as number, perPoint: perPoint as number }));
    expect(runeLevelBonus(chain, 75477)).toBe(769441);
    expect(pointsToNextBracket(chain, 75477)).toEqual({ left: 54723, last: true });
  });

  it('says how far the next bracket is, and when there is none', () => {
    expect(pointsToNextBracket(bonus, 2034)).toEqual({ left: 2034, last: true });
    expect(pointsToNextBracket(bonus, 0)).toEqual({ left: 1, last: false });
    expect(pointsToNextBracket(bonus, 4068)).toBeNull();
  });
});

describe('runeNext', () => {
  const held = (stones: number, crystal: number, ncg: number) => ({
    stones: new Map([
      ['RUNESTONE_FENRIR1', stones],
      ['RUNESTONE_MJOLNIR', stones],
    ]),
    crystal,
    ncg,
  });

  it('takes the cost of the level it goes to', () => {
    expect(runeNext(fenrir, 0, held(400, 2000, 0))).toMatchObject({
      cost: { stones: 400 },
      short: [],
    });
    expect(runeNext(fenrir, 2, held(60, 3000, 0))).toMatchObject({
      cost: { stones: 60 },
      short: [],
    });
  });

  it('says everything that is missing', () => {
    expect(runeNext(mjolnir, 1, held(199, 4999, 2.99))).toMatchObject({
      short: ['STONES', 'CRYSTAL', 'NCG'],
    });
  });

  it('stops at the highest level, and says when the sheet has no cost', () => {
    expect(runeNext(fenrir, 3, held(9999, 9999, 9))).toEqual({ kind: 'MAX' });
  });

  it('adds up the levels that can be paid together', () => {
    const all = [
      { stones: 400, crystal: 2000, ncg: 0 },
      { stones: 460, crystal: 5000, ncg: 0 },
      { stones: 520, crystal: 8000, ncg: 0 },
    ];
    expect(runeClimbs(fenrir, 0, held(9999, 9999, 0))).toEqual(all);
    expect(runeClimbs(fenrir, 0, held(520, 7999, 0))).toEqual(all.slice(0, 2));
    expect(runeClimbs(fenrir, 0, held(459, 9999, 0))).toEqual(all.slice(0, 1));
    expect(runeClimbs(fenrir, 0, held(399, 9999, 0))).toEqual([]);
    expect(runeClimbs(fenrir, 3, held(9999, 9999, 9))).toEqual([]);
    expect(runeClimbs(mjolnir, 0, held(9999, 9999, 2.99))).toHaveLength(1);
    // A level that could be missed ends the climb: it would be paid all the same.
    const risky = fenrir.costs.map((row) => (row.from === 2 ? { ...row, rate: 9999 } : row));
    expect(runeClimbs({ ...fenrir, costs: risky }, 0, held(9999, 9999, 0))).toHaveLength(1);
    expect(runeNext({ ...fenrir, costs: [] }, 1, held(1, 1, 1))).toEqual({ kind: 'NO_COST' });
  });
});
