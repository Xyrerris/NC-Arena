/** Which lots are proposed for a level, and how far a choice goes. */

import { parseRuneSheets } from '@/core/collection';
import type { AvatarRunes, StoneLot } from '@/core/common';
import { RUNE_SHEETS } from '@/core/testing/runeFixtures';

import { reachWith, stoneShop, stoneTargets, suggestLots } from './stoneChoice';

const BOOK = parseRuneSheets(RUNE_SHEETS);
const T = 'RUNESTONE_FENRIR1';
const HELD: AvatarRunes = {
  levels: new Map(),
  stones: new Map([[T, 390]]),
  crystal: 5000,
  ncg: 10,
  avatarLevel: 100,
  agentAddress: '0xAb01',
};
const lot = (price: number, quantity: number, n = 0, seller = 'f0'): StoneLot => ({
  productId: `${price}/${quantity}/${n}`,
  ticker: T,
  price,
  quantity,
  sellerAgentAddress: seller,
});
const shopOf = (lots: readonly StoneLot[], held = HELD) => {
  const shop = stoneShop(BOOK, held, new Map([[T, { kind: 'ready', listings: lots }]]), 10001);
  if (shop === null) throw new Error('no shop');
  return shop;
};

it('lists the lots by price per stone, without those of the same account', () => {
  const shop = shopOf([lot(2, 10), lot(1, 100), lot(1, 1000, 0, 'ab01'), lot(1, 10)]);
  expect(shop.lots.map((each) => each.productId)).toEqual(['1/100/0', '1/10/0', '2/10/0']);
  expect(stoneShop(BOOK, HELD, new Map([[T, { kind: 'failed' }]]), 10001)).toBeNull();
  expect(stoneShop(BOOK, HELD, new Map(), 1)).toBeNull();
});

it('aims at the levels that lack stones, as far as those on sale go', () => {
  // 400, 460 and 520 stones in all.
  const levels = (onSale: number, own = 390) =>
    stoneTargets(shopOf([lot(1, onSale)], { ...HELD, stones: new Map([[T, own]]) })).map(
      ({ level, missing }) => [level, missing],
    );
  expect(levels(200)).toEqual([
    [1, 10],
    [2, 70],
    [3, 130],
  ]);
  expect(levels(70)).toHaveLength(2);
  expect(levels(9)).toEqual([]);
  expect(levels(200, 410)).toEqual([
    [2, 50],
    [3, 110],
  ]);
  expect(levels(200, 520)).toEqual([]);
});

it('proposes 20 lots at most, and says how many more the level needs', () => {
  const shop = shopOf(Array.from({ length: 30 }, (_, n) => lot(1, 3, n)));
  const [first, second] = stoneTargets(shop);
  expect(suggestLots(shop, first)).toMatchObject({ later: 0, ids: { size: 4 } });
  expect(suggestLots(shop, second)).toMatchObject({ later: 4, ids: { size: 20 } });
  expect(suggestLots(shop, undefined)).toMatchObject({ later: 0, ids: { size: 0 } });
});

it('says how far the stones go, and how far the crystal and the NCG left do', () => {
  const at = (lots: StoneLot[], held = HELD) => reachWith(shopOf(lots, held), lots);
  expect(at([])).toEqual({ stones: 390, next: 1, enough: 0, payable: 0 });
  // Two levels take the 5000 crystal.
  expect(at([lot(1, 130)])).toEqual({ stones: 520, next: 1, enough: 3, payable: 2 });
  expect(at([lot(11, 130)])).toMatchObject({ enough: 3, payable: 0 });

  // Mjolnir's second level costs 3 NCG, paid with what the lots leave.
  const MJOLNIR = 'RUNESTONE_MJOLNIR';
  const held = { ...HELD, stones: new Map([[MJOLNIR, 0]]) };
  const reach = (price: number) => {
    const lots = [{ ...lot(price, 300), ticker: MJOLNIR }];
    const shop = stoneShop(
      BOOK,
      held,
      new Map([[MJOLNIR, { kind: 'ready', listings: lots }]]),
      10051,
    );
    return shop && reachWith(shop, lots);
  };
  expect(reach(7)).toMatchObject({ enough: 2, payable: 2 });
  expect(reach(7.5)).toMatchObject({ enough: 2, payable: 1 });
});
