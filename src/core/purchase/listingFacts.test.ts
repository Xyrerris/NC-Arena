import type { MarketListing } from '../common';

import { listingFacts, shortSeller } from './listingFacts';

describe('shortSeller', () => {
  it('keeps the ends of an address, with or without its prefix', () => {
    expect(shortSeller('ebb88102b3C561168aF72f71fdB9eA1469FDAA63')).toBe('0xebb8…AA63');
    expect(shortSeller('0xebb88102b3C561168aF72f71fdB9eA1469FDAA63')).toBe('0xebb8…AA63');
  });

  it('leaves a short value whole', () => {
    expect(shortSeller('abcd')).toBe('0xabcd');
  });
});

describe('listingFacts', () => {
  const listing = (combatPoint: number) =>
    ({ combatPoint, sellerAvatarAddress: 'abcd' }) as MarketListing;

  it('says combat power and seller, and no "CP 0" for what has none', () => {
    expect(listingFacts(listing(73498))).toBe('CP 73.498 · seller 0xabcd');
    expect(listingFacts(listing(0))).toBe('seller 0xabcd');
  });
});
