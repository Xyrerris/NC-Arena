/**
 * Lots of rune stones as the chain holds them (ADR-0057): the raw state of each product in the legacy
 * account, at lib9c's `Product.DeriveAddress` (HMAC-SHA1 of the market's address, keyed by the id).
 */

import { hmac } from '@noble/hashes/hmac.js';
import { sha1 } from '@noble/hashes/legacy.js';

import { err, ok, type Result, type TransactionSourceError } from '../common';
import { bytesToHex, hexToBytes } from '../common/bencodex';
import { parseStoneOffer, type StoneOffer, type StoneOfferSource } from '../common/stoneOffer';
import { guidBytes } from '../common/transaction';
import type { Planet } from '../model';
import { networkFailure, postGraphql } from './chainGraphql';
import { NODE_ENDPOINTS, type NodeEndpoints } from './nodeCollectionSource';
import { SHEET_ACCOUNT as LEGACY_ACCOUNT } from './nodeSheets';

const MARKET = hexToBytes('0000000000000000000000000000000000000017');
const encoder = new TextEncoder();

export const productAddress = (productId: string): string =>
  `0x${bytesToHex(hmac(sha1, encoder.encode(productId.toLowerCase()), MARKET))}`;

export class NodeStoneOfferSource implements StoneOfferSource {
  readonly name = 'node';

  constructor(private readonly endpoints: NodeEndpoints = NODE_ENDPOINTS) {}

  async readOffers(
    planet: Planet,
    productIds: readonly string[],
  ): Promise<Result<readonly (StoneOffer | null)[], TransactionSourceError>> {
    const endpoint = this.endpoints[planet];
    if (endpoint === undefined) return this.failed(`it does not serve ${planet}.`);
    if (productIds.length === 0 || productIds.some((id) => guidBytes(id) === null)) {
      return this.failed('a product id is malformed.');
    }
    const fields = productIds.map(
      (id, i) =>
        `p${i}: state(accountAddress: "${LEGACY_ACCOUNT}", address: "${productAddress(id)}")`,
    );
    const answer = await postGraphql(endpoint, `{ ${fields.join(' ')} }`);
    if (!answer.ok) return err(networkFailure(this.name, answer.error));
    const { data, errors } = answer.value;
    if (errors.length > 0) return this.failed(errors[0]?.message ?? 'an error with no text.');

    const offers: (StoneOffer | null)[] = [];
    for (const [i, id] of productIds.entries()) {
      const state = (data as Record<string, unknown> | null)?.[`p${i}`];
      // Only an explicit null says the lot is gone; a field that is missing says nothing.
      if (state === null) offers.push(null);
      else if (typeof state !== 'string') return this.failed('a lot did not come back.');
      else {
        try {
          offers.push(parseStoneOffer(state, id));
        } catch (cause) {
          return this.failed(cause instanceof Error ? cause.message : 'undecodable state.');
        }
      }
    }
    return ok(offers);
  }

  private failed(message: string): Result<never, TransactionSourceError> {
    return err({ reason: 'FAILED', message: `${this.name}: ${message}` });
  }
}
