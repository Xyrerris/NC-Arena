/** The rows, the header and the filters of the Runes screen, as plain values. */

import { parseRuneSheets } from '@/core/collection';
import type { AvatarRunes, StoneLot } from '@/core/common';
import { RUNE_SHEETS } from '@/core/testing/runeFixtures';

import {
  NO_FILTERS,
  bonusPercent,
  filterRunes,
  filtersSummary,
  sortRunes,
  climbGain,
  holdUnsettled,
  toRunesUi,
} from './runesUiState';
import type { StoneOutcomes } from './useStonePrices';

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
  avatarLevel: 100,
  agentAddress: '0xAbC0000000000000000000000000000000000001',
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
      gainText:
        '+4.452.368 CP with the rune bonus, where it is equipped · Rune bonus +23% at the next level',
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

it('finds a rune by any part of its name, whatever the case and the spaces', () => {
  expect(ids({ name: 'RUNE' })).toEqual([10035, 10001]);
  expect(ids({ name: '  hp   ru' })).toEqual([10001]);
  expect(ids({ name: '   ' })).toHaveLength(3);
  expect(ids({ name: 'odin' })).toEqual([]);
  expect(ids({ name: 'rune', status: 'MISSING' })).toEqual([10035]);
});

it('says which filters are in use', () => {
  expect(filtersSummary(NO_FILTERS)).toBe('any');
  expect(
    filtersSummary({
      name: ' Thor ',
      toBuy: true,
      status: 'READY',
      grade: 9,
      stat: 'HP',
      place: 'ARENA',
    }),
  ).toBe('“Thor” · Stones to buy · Can enhance · Grade 9 · HP · Arena');
});

it('says how far a rune can go with what is held, and what that gives', () => {
  const held: AvatarRunes = {
    ...HELD,
    levels: new Map(),
    stones: new Map([['RUNESTONE_FENRIR1', 519]]),
    crystal: 99_999,
  };
  const row = toRunesUi(BOOK, held).rows.find((each) => each.id === 10001);
  expect(row?.verdict).toBe('Can reach level 2 now');
  expect(row?.steps.map((step) => [step.from, step.levels, step.stones])).toEqual([
    [0, 1, 400],
    [0, 2, 460],
  ]);
  // One level says the same as the row.
  const cp = (text: string | null | undefined) => text?.split(' · ')[0];
  expect(cp(climbGain(BOOK, held, 10001, 1))).toBe(cp(row?.gainText));
  expect(climbGain(BOOK, held, 10001, 2)).toContain('Rune bonus +30,046%');
});

describe('with the market read', () => {
  const lot = (ticker: string, price: number, quantity: number, seller = 'f0'): StoneLot => ({
    productId: `${ticker}-${price}-${quantity}-${seller}`,
    ticker,
    price,
    quantity,
    sellerAgentAddress: seller,
  });
  const read = (ticker: string, ...listings: StoneLot[]): StoneOutcomes =>
    new Map([[ticker, { kind: 'ready', listings }]]);
  const CRI = 'RUNESTONE_CRI';
  const RICH: AvatarRunes = { ...HELD, ncg: 100 };
  const priced = (outcomes: StoneOutcomes, held = RICH) => toRunesUi(BOOK, held, outcomes);
  const at = (rows: ReturnType<typeof priced>, id: number) =>
    rows.rows.find((each) => each.id === id)!;

  it('says nothing about prices before a reading', () => {
    expect(ui.rows.every((each) => each.priceText === null && each.worth === null)).toBe(true);
  });

  it('prices the missing stones in whole lots, and what the level gives per NCG', () => {
    const rune = at(priced(read(CRI, lot(CRI, 4, 6), lot(CRI, 6, 6))), 10035);
    expect(rune.priceText).toBe('To buy: 12 stones in 2 lots, 10 NCG (0,833 per stone)');
    // 70000 of its own, and 3 CRI at 2000 CP a point with the bonus of 513 points.
    expect(rune.worth?.CP).toBeCloseTo((70000 + 6000 * 0.53552) / 10, 0);
    expect(rune.worthText).toBe('7.321 CP per NCG · bonus +4,6% per 100 NCG');
    expect(rune.a11y).toContain('10 NCG');
  });

  it('offers stones wherever some are on sale and a level is left to use them for', () => {
    const canBuy = (outcomes: StoneOutcomes, held = RICH, id = 10035) =>
      at(priced(outcomes, held), id).canBuy;
    expect(canBuy(read(CRI, lot(CRI, 1, 10)))).toBe(true);
    // Too few, over the balance, crystal short, or stones enough already: still one's own choice.
    expect(canBuy(read(CRI, lot(CRI, 1, 4)))).toBe(true);
    expect(canBuy(read(CRI, lot(CRI, 101, 10)))).toBe(true);
    expect(canBuy(read(CRI, lot(CRI, 1, 10)), { ...RICH, crystal: 99 })).toBe(true);
    expect(canBuy(read(CRI, lot(CRI, 1, 1)), { ...RICH, stones: new Map([[CRI, 10]]) })).toBe(true);

    expect(canBuy(read(CRI))).toBe(false);
    expect(canBuy(new Map([[CRI, { kind: 'failed' }]]))).toBe(false);
    expect(canBuy(read(CRI, lot(CRI, 1, 10, RICH.agentAddress)))).toBe(false);
    const FENRIR = 'RUNESTONE_FENRIR1';
    expect(canBuy(read(FENRIR, lot(FENRIR, 1, 10)), RICH, 10001)).toBe(false);
  });

  it('leaves out the lots of the same account, however the address is spelled', () => {
    const own = lot(CRI, 1, 10, 'abc0000000000000000000000000000000000001');
    expect(at(priced(read(CRI, own)), 10035).priceText).toBe('No stones on sale');
  });

  it('tells not enough, not read and over the balance apart', () => {
    expect(at(priced(read(CRI, lot(CRI, 1, 4))), 10035)).toMatchObject({
      priceText: 'Only 4 stones on sale, not enough',
      worth: null,
    });
    expect(at(priced(new Map([[CRI, { kind: 'failed' }]])), 10035).priceText).toBe(
      'The price of its stones was not read',
    );
    expect(at(priced(read(CRI, lot(CRI, 101, 10))), 10035).priceText).toContain(
      'more than you hold',
    );
  });

  it('does not rank a level the crystal does not reach', () => {
    const rune = at(priced(read(CRI, lot(CRI, 1, 10)), { ...RICH, crystal: 99 }), 10035);
    expect(rune).toMatchObject({ worth: null, worthText: null });
    expect(rune.priceText).toContain('1 NCG');
  });

  it('keeps only the runes with stones to buy at a known price', () => {
    const wanted = (outcomes: StoneOutcomes) =>
      filterRunes(priced(outcomes).rows, { ...NO_FILTERS, toBuy: true }).map((each) => each.id);
    // Mjolnir has its stones and Fenrir is finished.
    expect(wanted(read(CRI, lot(CRI, 1, 10)))).toEqual([10035]);
    expect(wanted(read(CRI, lot(CRI, 1, 4)))).toEqual([]);
    expect(wanted(new Map([[CRI, { kind: 'failed' }]]))).toEqual([]);
  });

  it('sorts by worth, with what has no price last', () => {
    const rows = priced(read(CRI, lot(CRI, 1, 10))).rows;
    expect(sortRunes(rows, 'GRADE')).toBe(rows);
    // Mjolnir has its stones: 3 NCG for 4 million CP and 23 points of bonus.
    expect(sortRunes(rows, 'CP').map((each) => each.id)).toEqual([10051, 10035, 10001]);
    const free = priced(read(CRI), { ...RICH, stones: new Map([[CRI, 10]]) }).rows;
    expect(sortRunes(free, 'BONUS').map((each) => each.id)).toEqual([10035, 10051, 10001]);
  });
});

it('offers nothing on a rune whose last payment has not been read, and leaves the others', () => {
  const held: AvatarRunes = {
    ...HELD,
    levels: new Map(),
    stones: new Map([
      ['RUNESTONE_FENRIR1', 400],
      ['RUNESTONE_MJOLNIR', 100],
    ]),
  };
  const { rows } = toRunesUi(BOOK, held);
  expect(holdUnsettled(rows, new Set())).toBe(rows);
  const after = holdUnsettled(
    rows.map((row) => ({ ...row, canBuy: true, canFind: true })),
    new Set([10001]),
  );
  const of = (list: typeof rows, id: number) => list.find((each) => each.id === id);
  expect(of(rows, 10001)?.steps).toHaveLength(1);
  expect(of(after, 10001)).toMatchObject({
    steps: [],
    canBuy: false,
    canFind: false,
    settling: true,
    verdict: 'Updating after your payment…',
  });
  expect(of(after, 10051)).toEqual({ ...of(rows, 10051), canBuy: true, canFind: true });
  expect(of(after, 10051)?.steps).toHaveLength(1);
});
