/**
 * A lot of rune stones as the **chain** holds it (ADR-0057). The purchase action names neither the
 * stone nor how many there are, and the market service is only a copy: what is paid for is read here,
 * from lib9c's `FavProduct`, before anything is signed.
 *
 * A product never changes under its id (a new price is a new product), so what was read is what the
 * purchase gets, or the purchase fails.
 */

import type { Planet } from '../model';
import { bytesToHex, decodeBencodex, dictGet, hexToBytes, type BencodexValue } from './bencodex';
import type { Result } from './result';
import { guidBytes } from './transaction';
import type { TransactionSourceError } from './transactionSource';

export interface StoneOffer {
  readonly productId: string;
  readonly ticker: string;
  readonly quantity: number;
  /** The currency and the amount as the chain wrote them. */
  readonly currency: BencodexValue;
  readonly rawPrice: bigint;
  readonly sellerAgent: Uint8Array;
  readonly sellerAvatar: Uint8Array;
}

export interface StoneOfferSource {
  readonly name: string;
  /** One per id, in order; null when the lot is no longer on sale. All of them, or a failure. */
  readOffers(
    planet: Planet,
    productIds: readonly string[],
  ): Promise<Result<readonly (StoneOffer | null)[], TransactionSourceError>>;
}

const amount = (value: BencodexValue | undefined): readonly [BencodexValue, bigint] => {
  const [currency, raw] = Array.isArray(value) && value.length === 2 ? value : [];
  if (currency === undefined || typeof raw !== 'bigint' || raw <= 0n) {
    throw new Error('an amount is in an unknown layout');
  }
  return [currency, raw];
};

const isAddress = (value: BencodexValue | undefined): value is Uint8Array =>
  value instanceof Uint8Array && value.length === 20;

/** Throws on anything that is not a lot of whole, legacy-currency stones under this very id. */
export function parseStoneOffer(hex: string, productId: string): StoneOffer {
  const state = decodeBencodex(hexToBytes(hex));
  if (!Array.isArray(state) || state.length !== 7 || state[1] !== 'FungibleAssetValue') {
    throw new Error('the product is not a lot of stones');
  }
  const id = guidBytes(productId);
  if (id === null || !(state[0] instanceof Uint8Array) || bytesToHex(state[0]) !== bytesToHex(id)) {
    throw new Error('the product is another one');
  }
  const [currency, rawPrice] = amount(state[2]);
  const [stone, quantity] = amount(state[6]);
  const ticker = dictGet(stone, 'ticker');
  const places = dictGet(stone, 'decimalPlaces');
  // The currency `RuneEnhancement` spends: no decimals and no minters.
  if (
    typeof ticker !== 'string' ||
    !(places instanceof Uint8Array) ||
    places.length !== 1 ||
    places[0] !== 0 ||
    dictGet(stone, 'minters') !== null ||
    quantity > BigInt(Number.MAX_SAFE_INTEGER)
  ) {
    throw new Error('the stones are in an unknown currency');
  }
  const [sellerAgent, sellerAvatar] = [state[4], state[5]];
  if (!isAddress(sellerAgent) || !isAddress(sellerAvatar)) {
    throw new Error('the seller is in an unknown layout');
  }
  return {
    productId,
    ticker,
    quantity: Number(quantity),
    currency,
    rawPrice,
    sellerAgent,
    sellerAvatar,
  };
}
