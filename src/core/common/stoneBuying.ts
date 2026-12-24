/**
 * Buying the stones a rune's next level is missing (ADR-0057): several lots, one `buy_product3`, all
 * or nothing. Every rule can only refuse, and the order is the purchases': rules, record, key.
 *
 * What is checked is the lot on the chain against the lot the person saw: the stone, how many, the
 * price. Records go in the purchases' log under the product ids, so no lot is paid twice. And since
 * other lots of the same stone would do as well, a rune with something of unknown end buys nothing.
 */

import type { ViewerAvatar } from '../model';
import { bytesToHex, encodeBencodex } from './bencodex';
import { signAction, type DryRun, type DryRunError } from './purchaseDryRun';
import { carryOut, describeFailure, type Carried } from './purchaseFlow';
import {
  appendRecord,
  unsettledRecords,
  type PurchaseLogStore,
  type PurchaseRecord,
} from './purchaseLog';
import { blocksPurchase, limitRefusal, type PurchaseMode } from './purchasePolicy';
import { err, type Result } from './result';
import type { AvatarRunes, StoneLot } from './runeSource';
import type { StoneOffer } from './stoneOffer';
import { MAX_PRODUCTS, addressBytes, buildBuyStones, rawAmount } from './transaction';
import type { TransactionSender } from './transactionSender';
import type { TransactionSource } from './transactionSource';

/** The stones for one level of one rune, as the person saw them. */
export interface StoneOrder {
  readonly runeId: number;
  readonly runeName: string;
  readonly ticker: string;
  /** The level the rune is at. */
  readonly from: number;
  /** How many of the stones are held. */
  readonly held: number;
  /** At most `MAX_PRODUCTS`. */
  readonly lots: readonly StoneLot[];
  /** Lots the level needs beyond these. */
  readonly later: number;
}

/** What the lots cost, summed in whole hundredths. */
export const orderNcg = (lots: readonly StoneLot[]): number =>
  lots.reduce((sum, { price }) => sum + Math.round(price * 100), 0) / 100;

export const orderStones = (lots: readonly StoneLot[]): number =>
  lots.reduce((sum, { quantity }) => sum + quantity, 0);

export interface StoneRefusal {
  readonly code:
    | 'LOG_UNREADABLE'
    | 'UNSETTLED'
    | 'ALREADY'
    | 'NOT_READ'
    | 'WRONG_ACCOUNT'
    | 'MOVED'
    | 'GONE'
    | 'DIFFERENT'
    | 'SELF'
    | 'LIMIT'
    | 'SHORT';
  readonly message: string;
  /** The lots that are of no use any more, for the list to drop. */
  readonly gone?: readonly string[];
}

export interface StonePolicyInput {
  readonly avatar: ViewerAvatar;
  readonly order: StoneOrder;
  /** What the avatar has, read just now, or null when it could not be read. */
  readonly fresh: AvatarRunes | null;
  /** The lots as the chain has them now, in the order's order, or null when not read. */
  readonly offers: readonly (StoneOffer | null)[] | null;
  readonly limitNcg: number | null;
  readonly batchLimitNcg: number | null;
  readonly keyAddress: string;
  readonly log: readonly PurchaseRecord[];
}

const hexOf = (address: string): string => {
  const bytes = addressBytes(address);
  return bytes === null ? '' : bytesToHex(bytes);
};
const NCG_DECIMALS = 2;

export function checkStones(input: StonePolicyInput): StoneRefusal | null {
  const { avatar, order, fresh, offers } = input;
  const { lots } = order;
  const refuse = (
    code: StoneRefusal['code'],
    message: string,
    gone?: readonly string[],
  ): StoneRefusal => ({ code, message, gone });

  const past = input.log.filter((record) => record.planet === avatar.planet);
  if (unsettledRecords(past).some((record) => record.itemId === order.runeId)) {
    return refuse(
      'UNSETTLED',
      'Something sent for this rune has no known end yet. Look at your stones and its level; if ' +
        'you are sure, clear it on the wallet page under You.',
    );
  }
  const taken = new Set(past.filter(blocksPurchase).map((record) => record.productId));
  const bought = lots.filter((lot) => taken.has(lot.productId)).map((lot) => lot.productId);
  if (bought.length > 0) {
    return refuse(
      'ALREADY',
      'A lot here was already bought. The list is updated: close and look again.',
      bought,
    );
  }
  if (fresh === null || offers === null || offers.length !== lots.length) {
    return refuse('NOT_READ', 'The lots could not be read on the chain, so nothing was signed.');
  }
  const account = hexOf(fresh.agentAddress);
  if (account === '' || account !== hexOf(input.keyAddress)) {
    return refuse('WRONG_ACCOUNT', 'This keystore is not the account of your avatar.');
  }
  if (
    (fresh.levels.get(order.runeId) ?? 0) !== order.from ||
    (fresh.stones.get(order.ticker) ?? 0) !== order.held
  ) {
    return refuse('MOVED', 'Your level or your stones have changed. Refresh and look again.');
  }
  const gone = lots.filter((_, i) => offers[i] === null).map((lot) => lot.productId);
  if (gone.length > 0) {
    return refuse(
      'GONE',
      `${gone.length} of the lots ${gone.length === 1 ? 'was' : 'were'} sold or withdrawn, so ` +
        'nothing was bought. The list is updated: close and look at the new price.',
      gone,
    );
  }
  const different = lots
    .filter((lot, i) => {
      const offer = offers[i];
      return (
        offer == null ||
        offer.productId !== lot.productId ||
        lot.ticker !== order.ticker ||
        offer.ticker !== order.ticker ||
        offer.quantity !== lot.quantity ||
        offer.rawPrice !== rawAmount(lot.price, NCG_DECIMALS)
      );
    })
    .map((lot) => lot.productId);
  if (different.length > 0) {
    return refuse(
      'DIFFERENT',
      'The chain holds a lot that is not the one shown here, so nothing was bought. It is now ' +
        'left out: close and look again.',
      different,
    );
  }
  const buyer = hexOf(avatar.address);
  if (
    offers.some(
      (offer) =>
        offer !== null &&
        (bytesToHex(offer.sellerAgent) === account || bytesToHex(offer.sellerAvatar) === buyer),
    )
  ) {
    return refuse('SELF', 'One of the lots is yours: you cannot buy from yourself.');
  }
  const over = overLimits(lots, input.limitNcg, input.batchLimitNcg);
  if (over !== null) return refuse('LIMIT', over);
  if (fresh.ncg < orderNcg(lots)) return refuse('SHORT', 'Your balance is below the price.');
  return null;
}

/** The limits alone, which can be said before a passphrase is asked. */
export function overLimits(
  lots: readonly StoneLot[],
  limitNcg: number | null,
  batchLimitNcg: number | null,
): string | null {
  const dearest = lots.reduce((most, { price }) => Math.max(most, price), 0);
  const single = limitRefusal(dearest, limitNcg);
  if (single !== null) {
    return limitNcg === null
      ? single.message
      : `One lot costs more than your limit of ${limitNcg} NCG.`;
  }
  if (lots.length === 1) return null;
  if (batchLimitNcg === null) {
    return 'Several lots count as a batch: set a batch limit first, on the wallet page under You.';
  }
  return orderNcg(lots) > batchLimitNcg
    ? `Together the lots cost more than your batch limit of ${batchLimitNcg} NCG.`
    : null;
}

export interface StoneRequest extends Omit<StonePolicyInput, 'log'> {
  readonly mode: PurchaseMode;
  readonly source: TransactionSource;
  /** Needed for `live`; a dry run is not given one and cannot send. */
  readonly sender?: TransactionSender;
  /** 32 bytes. Used for the one signature and not kept. */
  readonly privateKey: Uint8Array;
  readonly log: PurchaseLogStore;
  readonly actionId: Uint8Array;
  /** One per lot. */
  readonly recordIds: readonly string[];
  readonly at: number;
}

export type StoneOutcome =
  | { readonly kind: 'refused'; readonly refusal: StoneRefusal }
  | { readonly kind: 'live-unavailable' }
  | Carried;

export async function runStonePurchase(request: StoneRequest): Promise<StoneOutcome> {
  const { avatar, order, mode, recordIds } = request;
  const { lots } = order;
  if (mode === 'live' && request.sender === undefined) return { kind: 'live-unavailable' };
  if (lots.length === 0 || lots.length > MAX_PRODUCTS || new Set(recordIds).size !== lots.length) {
    throw new Error('One payment holds 1 to 20 lots, with a record each.');
  }
  const stored = request.log.read();
  if (stored.unreadable) {
    return {
      kind: 'refused',
      refusal: {
        code: 'LOG_UNREADABLE',
        message: 'The record of purchases could not be read, so nothing is bought over it.',
      },
    };
  }
  const refusal = checkStones({ ...request, log: stored.records });
  if (refusal !== null) return { kind: 'refused', refusal };

  // No `await` since the log was read: two attempts cannot both pass the check above.
  request.log.write(
    lots.reduce<readonly PurchaseRecord[]>(
      (records, lot, i) =>
        appendRecord(records, {
          id: recordIds[i] as string,
          productId: lot.productId,
          planet: avatar.planet,
          itemId: order.runeId,
          what: `${order.runeName}, ${lot.quantity} stones`,
          price: lot.price,
          mode,
          status: 'prepared',
          at: request.at,
          transactionId: null,
          note: null,
        }),
      stored.records,
    ),
  );
  // `checkStones` has refused a lot that was not read.
  const signed = await sign(request, request.offers as readonly StoneOffer[]);
  return carryOut({ ...request, planet: avatar.planet }, recordIds, signed);
}

async function sign(
  { avatar, source, privateKey, actionId }: StoneRequest,
  offers: readonly StoneOffer[],
): Promise<Result<DryRun, DryRunError>> {
  const gold = await source.goldCurrency(avatar.planet);
  if (!gold.ok) return err({ stage: 'currency', message: gold.error.message });
  const { currency, decimalPlaces } = gold.value;
  const paid = bytesToHex(encodeBencodex(currency));
  if (
    decimalPlaces !== NCG_DECIMALS ||
    offers.some((offer) => bytesToHex(encodeBencodex(offer.currency)) !== paid)
  ) {
    return err({ stage: 'currency', message: 'a lot is not priced in NCG.' });
  }
  const plain = buildBuyStones({ buyerAvatar: avatar.address, offers, currency, actionId });
  if (!plain.ok) return err({ stage: 'build', message: plain.error.message });
  return signAction({ planet: avatar.planet, source, privateKey, plain: plain.value });
}

export const describeStoneFailure = (exceptions: readonly string[]): string =>
  exceptions.some((name) => name.includes('ProductNotFound'))
    ? 'a lot was sold in the meantime. Read the prices again.'
    : describeFailure(exceptions);
