/** What a rune level is worth, and what a set of lots costs. */

import type { StoneLot } from '../common';
import { runeCp, stonePurchase } from './runeValue';

const lot = (price: number, quantity: number): StoneLot => ({
  productId: `${price}/${quantity}`,
  ticker: 'RUNESTONE_CRI',
  price,
  quantity,
  sellerAgentAddress: 'f0',
});
const bought = (needed: number, ...lots: StoneLot[]) => {
  const purchase = stonePurchase(lots, needed);
  return purchase === null
    ? null
    : [purchase.ncg, purchase.stones, purchase.lots.map((each) => each.productId).sort()];
};

describe('runeCp', () => {
  const level = (stat: string, value: number) => ({
    cp: 1000,
    stats: [{ stat, value }],
    skill: null,
  });

  it('adds what the bonus gives to each stat, as lib9c counts it', () => {
    // At +100 % the bonus is worth the stat itself; an avatar of level 10.
    const cp = (stat: string) => runeCp(level(stat, 100), 100_000, 10);
    expect(['HP', 'ATK', 'DEF', 'SPD', 'HIT', 'CRI', 'CDMG'].map(cp)).toEqual([
      1070, 2050, 2050, 1300, 1230, 21000, 4000,
    ]);
    expect(runeCp(level('ATK', 100), 0, 10)).toBe(1000);
  });

  it('is nothing for a rune not owned', () => {
    expect(runeCp(undefined, 100_000, 10)).toBe(0);
  });
});

describe('stonePurchase', () => {
  it('buys the cheapest stones first', () => {
    expect(bought(10, lot(9, 5), lot(1, 5), lot(2, 5))).toEqual([3, 10, ['1/5', '2/5']]);
  });

  it('does not buy a big lot for the sake of its unit price', () => {
    expect(bought(1, lot(100, 1000), lot(1, 1))).toEqual([1, 1, ['1/1']]);
    expect(bought(12, lot(1, 10), lot(50, 1000), lot(2, 2))).toEqual([3, 12, ['1/10', '2/2']]);
  });

  it('leaves out a lot the others make unnecessary', () => {
    expect(bought(10, lot(1, 5), lot(3, 10))).toEqual([3, 10, ['3/10']]);
  });

  it('is null when all of them are not enough, and exact when they just are', () => {
    expect(bought(11, lot(1, 5), lot(1, 5))).toBeNull();
    expect(bought(1)).toBeNull();
    expect(bought(10, lot(1, 5), lot(1, 5))?.slice(0, 2)).toEqual([2, 10]);
  });
});
