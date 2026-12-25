/**
 * Enhancing a rune by one or more levels, from the person's "enhance" to the signature or the send (ADR-0056,
 * ADR-0058).
 *
 * The action is lib9c's `runeEnhancement2`: the avatar, the rune, and how many levels to climb **from
 * wherever the rune is when it executes**. It names no level and no cost, so nothing on the chain
 * stops a second one from climbing again and paying again. Three things here do:
 *
 * - the level and what is held are read again just before signing, and a level that is not the one
 *   the person saw is refused;
 * - the record is written before the key is touched, in the purchases' own log, under a key that
 *   holds the level it starts from. A level that was climbed, or may have been, is not climbed again;
 * - while one enhancement of a rune has no known end, no other of that rune begins, at any level.
 *
 * Signing, sending and waiting are the purchases' (`signAction`, `carryOut`, `awaitPurchase`).
 */

import type { ViewerAvatar } from '../model';
import { dict, type BencodexValue } from './bencodex';
import { signAction } from './purchaseDryRun';
import { carryOut, type Carried } from './purchaseFlow';
import {
  appendRecord,
  unsettledRecords,
  type PurchaseLogStore,
  type PurchaseRecord,
} from './purchaseLog';
import { blocksPurchase, limitRefusal, type PurchaseMode } from './purchasePolicy';
import { err, ok, type Result } from './result';
import type { AvatarRunes } from './runeSource';
import { addressBytes, type TransactionError } from './transaction';
import type { TransactionSender } from './transactionSender';
import type { TransactionSource } from './transactionSource';

export const RUNE_ENHANCEMENT_TYPE_ID = 'runeEnhancement2';

export interface RuneEnhancementArgs {
  readonly avatar: string;
  readonly runeId: number;
  /** How many levels to climb, each at its own cost. */
  readonly levels: number;
  /** 16 bytes: the action's own id. */
  readonly actionId: Uint8Array;
}

export function buildRuneEnhancement({
  avatar,
  runeId,
  levels,
  actionId,
}: RuneEnhancementArgs): Result<BencodexValue, TransactionError> {
  const address = addressBytes(avatar);
  if (address === null) {
    return err({
      code: 'BAD_ADDRESS',
      message: 'The avatar address is not 40 hexadecimal digits.',
    });
  }
  if (!Number.isSafeInteger(runeId) || runeId <= 0 || !Number.isSafeInteger(levels) || levels < 1) {
    return err({ code: 'BAD_OFFER', message: 'The rune or the number of levels makes no sense.' });
  }
  if (actionId.length !== 16) {
    return err({ code: 'BAD_OFFER', message: 'An action id is 16 bytes.' });
  }
  return ok(
    dict([
      ['type_id', RUNE_ENHANCEMENT_TYPE_ID],
      [
        'values',
        dict([
          ['a', address],
          ['id', actionId],
          ['r', String(runeId)],
          ['t', String(levels)],
        ]),
      ],
    ]),
  );
}

/** The levels of one rune to climb in one payment, as the person saw them. */
export interface RuneStep {
  readonly runeId: number;
  readonly ticker: string;
  /** The level it is at; 0 is a rune not owned yet. */
  readonly from: number;
  /** How many levels to climb; the costs are for all of them. */
  readonly levels: number;
  readonly stones: number;
  readonly crystal: number;
  readonly ncg: number;
}

export interface EnhanceRefusal {
  readonly code:
    | 'LOG_UNREADABLE'
    | 'UNSETTLED'
    | 'ALREADY'
    | 'NOT_READ'
    | 'WRONG_ACCOUNT'
    | 'LEVEL_MOVED'
    | 'LIMIT'
    | 'SHORT';
  readonly message: string;
}

const RECORD_PREFIX = 'rune/';

const runeKey = (avatar: ViewerAvatar, runeId: number): string =>
  `${RECORD_PREFIX}${avatar.address.trim().toLowerCase().replace(/^0x/, '')}/${runeId}/`;

/** Whether a record of the log is an enhancement and not a purchase. */
export const isEnhancement = (productId: string): boolean => productId.startsWith(RECORD_PREFIX);

export interface EnhancePolicyInput {
  readonly avatar: ViewerAvatar;
  readonly shown: RuneStep;
  /** What the avatar has, read just now, or null when it could not be read. */
  readonly fresh: AvatarRunes | null;
  readonly limitNcg: number | null;
  /** The account of the key that would sign. */
  readonly keyAddress: string;
  readonly log: readonly PurchaseRecord[];
}

/** Every rule can only refuse, as `checkPurchase`. */
export function checkEnhancement(input: EnhancePolicyInput): EnhanceRefusal | null {
  const { avatar, shown, fresh } = input;
  const key = runeKey(avatar, shown.runeId);
  const past = input.log.filter(
    (record) => record.planet === avatar.planet && record.productId.startsWith(key),
  );
  if (unsettledRecords(past).length > 0) {
    return {
      code: 'UNSETTLED',
      message:
        'An enhancement of this rune has no known end yet. Look at its level; if you are sure, ' +
        'clear it on the wallet page under You.',
    };
  }
  if (past.some((record) => record.productId === `${key}${shown.from}` && blocksPurchase(record))) {
    return {
      code: 'ALREADY',
      message: 'This level was already climbed. Refresh the list to see the new one.',
    };
  }
  if (fresh === null) {
    return {
      code: 'NOT_READ',
      message: 'Your runes could not be read again, so nothing was signed.',
    };
  }
  const account = addressBytes(fresh.agentAddress);
  const key20 = addressBytes(input.keyAddress);
  if (account === null || key20 === null || account.some((byte, i) => byte !== key20[i])) {
    return { code: 'WRONG_ACCOUNT', message: 'This keystore is not the account of your avatar.' };
  }
  const level = fresh.levels.get(shown.runeId) ?? 0;
  if (level !== shown.from) {
    return {
      code: 'LEVEL_MOVED',
      message: `The rune is at level ${level} now, not ${shown.from}. Refresh and look again.`,
    };
  }
  const limit = shown.ncg > 0 ? limitRefusal(shown.ncg, input.limitNcg) : null;
  if (limit !== null) return { code: 'LIMIT', message: limit.message };
  const missing = [
    (fresh.stones.get(shown.ticker) ?? 0) < shown.stones ? 'stones' : null,
    fresh.crystal < shown.crystal ? 'crystal' : null,
    fresh.ncg < shown.ncg ? 'NCG' : null,
  ].filter((part) => part !== null);
  return missing.length === 0
    ? null
    : {
        code: 'SHORT',
        message: `Not enough ${missing.join(' and ')} for ${shown.levels === 1 ? 'this level' : `these ${shown.levels} levels`}.`,
      };
}

export interface EnhanceRequest extends Omit<EnhancePolicyInput, 'log'> {
  readonly mode: PurchaseMode;
  readonly source: TransactionSource;
  /** Needed for `live`; a dry run is not given one and cannot send. */
  readonly sender?: TransactionSender;
  /** 32 bytes. Used for the one signature and not kept. */
  readonly privateKey: Uint8Array;
  readonly log: PurchaseLogStore;
  readonly actionId: Uint8Array;
  readonly recordId: string;
  readonly at: number;
}

export type EnhanceOutcome =
  | { readonly kind: 'refused'; readonly refusal: EnhanceRefusal }
  | { readonly kind: 'live-unavailable' }
  | Carried;

export async function runEnhancement(request: EnhanceRequest): Promise<EnhanceOutcome> {
  const { avatar, shown, mode } = request;
  if (mode === 'live' && request.sender === undefined) return { kind: 'live-unavailable' };

  const stored = request.log.read();
  if (stored.unreadable) {
    return {
      kind: 'refused',
      refusal: {
        code: 'LOG_UNREADABLE',
        message: 'The record of what was sent could not be read, so nothing is sent over it.',
      },
    };
  }
  const refusal = checkEnhancement({ ...request, log: stored.records });
  if (refusal !== null) return { kind: 'refused', refusal };

  request.log.write(
    appendRecord(stored.records, {
      id: request.recordId,
      productId: `${runeKey(avatar, shown.runeId)}${shown.from}`,
      planet: avatar.planet,
      itemId: shown.runeId,
      what: `Rune ${shown.runeId}, level ${shown.from} to ${shown.from + shown.levels}`,
      price: shown.ncg,
      mode,
      status: 'prepared',
      at: request.at,
      transactionId: null,
      note: null,
    }),
  );

  const plain = buildRuneEnhancement({
    avatar: avatar.address,
    runeId: shown.runeId,
    levels: shown.levels,
    actionId: request.actionId,
  });
  const signed = plain.ok
    ? await signAction({
        planet: avatar.planet,
        source: request.source,
        privateKey: request.privateKey,
        plain: plain.value,
      })
    : err({ stage: 'build' as const, message: plain.error.message });
  return carryOut({ ...request, planet: avatar.planet }, [request.recordId], signed);
}

/** Why the chain refused an enhancement, in words. */
export function describeEnhanceFailure(exceptions: readonly string[]): string {
  const names = exceptions.map((name) => name.split('.').pop() ?? name).join(', ');
  if (names.includes('NotEnoughFungibleAssetValue')) return 'not enough stones, crystal or NCG.';
  if (names.includes('InsufficientBalance')) return 'not enough Mead for the fee.';
  if (names.includes('RuneCost')) return 'the rune is at its highest level.';
  if (names.includes('FailedLoadState')) {
    return 'the avatar does not exist or is not this account’s.';
  }
  return names === '' ? 'no reason given.' : `${names}.`;
}
