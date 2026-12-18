/**
 * What tells one listing of a piece from another: its combat power and who sells it. Said the same
 * way wherever a purchase is chosen or confirmed, so two offers of one item at one price can be told
 * apart before paying.
 */

import { statFormatter, type MarketListing } from '@/core/common';

import { purchaseStrings as words } from './strings';

export const shortSeller = (address: string): string => {
  const bare = address.replace(/^0x/i, '');
  return bare.length <= 8 ? `0x${bare}` : `0x${bare.slice(0, 4)}…${bare.slice(-4)}`;
};

export const listingFacts = (listing: MarketListing): string => {
  const seller = words.listingSeller(shortSeller(listing.sellerAvatarAddress));
  // A material has no combat power, and "CP 0" would be noise.
  return listing.combatPoint > 0
    ? `${words.listingCp(statFormatter.exact(listing.combatPoint))} · ${seller}`
    : seller;
};
