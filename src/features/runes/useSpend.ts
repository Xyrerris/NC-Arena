/**
 * What enhancing a rune and buying its stones have in common (ADR-0056, ADR-0057): the keystore is
 * opened with a passphrase that is an argument, what the avatar has is read again, the key is cleared
 * as soon as it has signed, and only an attempt that resolved to `live` is handed the sender. Then
 * the transaction is watched until the chain decides.
 */

import { useCallback, useEffect, useRef, useState } from 'react';

import type { AvatarRunes, TransactionSender, TransactionSource } from '@/core/common';
import { openKeystore, parseKeystore } from '@/core/common/keystore';
import { awaitPurchase, type AwaitOutcome, type Carried } from '@/core/common/purchaseFlow';
import { purchaseLogOver, type PurchaseLogStore } from '@/core/common/purchaseLog';
import { resolveMode, type PurchaseMode } from '@/core/common/purchasePolicy';
import { useArenaData, type PurchaseStore } from '@/core/data';
import type { ViewerAvatar } from '@/core/model';

import { runesStrings as words } from './strings';

export type SpendOutcome =
  | {
      readonly kind: 'refused';
      readonly refusal: {
        readonly code: string;
        readonly message: string;
        /** What was left out of the request because of it: the rest can be tried. */
        readonly gone?: readonly string[];
      };
    }
  | { readonly kind: 'live-unavailable' }
  | Carried;

export type SpendState =
  | { readonly kind: 'idle' | 'working' }
  | { readonly kind: 'problem'; readonly message: string }
  | { readonly kind: 'done'; readonly outcome: SpendOutcome }
  | { readonly kind: 'waiting'; readonly transactionId: string; readonly uncertain: boolean }
  | {
      readonly kind: 'settled';
      readonly transactionId: string;
      readonly outcome: AwaitOutcome;
    };

export interface SpendTools {
  /** What the avatar has, read just now, or null when it could not be read. */
  readonly fresh: AvatarRunes | null;
  readonly keyAddress: string;
  readonly privateKey: Uint8Array;
  readonly mode: PurchaseMode;
  readonly source: TransactionSource;
  readonly sender: TransactionSender | undefined;
  readonly log: PurchaseLogStore;
  readonly purchases: PurchaseStore;
  readonly at: number;
}

export interface SpendPlan {
  readonly avatar: ViewerAvatar;
  readonly ticker: string;
  /** Checks, records, signs and, in live mode, sends. The records are the ones it wrote. */
  readonly act: (
    tools: SpendTools,
  ) => Promise<{ readonly outcome: SpendOutcome; readonly recordIds: readonly string[] }>;
  readonly describeFailure: (exceptions: readonly string[]) => string;
  /** Told of what was sent, even if the sheet was closed meanwhile. */
  readonly onSent: () => void;
  readonly onConfirmed: () => void;
  /** The chain refused it, or its end is not known. */
  readonly onUnconfirmed: () => void;
}

export interface Spend {
  readonly state: SpendState;
  readonly mode: PurchaseMode;
  readonly hasKeystore: boolean;
  readonly run: (passphrase: string) => void;
  /** Forgets what the last attempt said, once it is over: what is asked has changed. */
  readonly reset: () => void;
}

export const useSpend = (plan: SpendPlan): Spend => {
  const { keystore, transactions, purchases, sender, runes } = useArenaData();
  const mode = resolveMode(purchases?.getMode() ?? null);
  const [state, setState] = useState<SpendState>({ kind: 'idle' });
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  // Set at the press and not at the next render, so two quick presses are one attempt.
  const busy = useRef(false);

  const run = useCallback(
    (passphrase: string): void => {
      if (busy.current) return;
      const show = (next: SpendState): void => {
        if (mounted.current) setState(next);
      };
      if (
        keystore === undefined ||
        transactions === undefined ||
        purchases === undefined ||
        runes === undefined
      ) {
        show({ kind: 'problem', message: words.spendUnavailable });
        return;
      }
      const stored = keystore.get();
      const parsed = stored === null ? null : parseKeystore(stored);
      if (parsed === null || !parsed.ok) {
        show({
          kind: 'problem',
          message: parsed === null ? words.spendNoKeystore : parsed.error.message,
        });
        return;
      }

      busy.current = true;
      show({ kind: 'working' });
      const attempt = async (): Promise<void> => {
        const opened = await openKeystore(parsed.value, passphrase);
        if (!opened.ok) {
          show({
            kind: 'problem',
            message:
              opened.error.code === 'WRONG_PASSPHRASE' ? words.spendWrong : opened.error.message,
          });
          return;
        }
        const log = purchaseLogOver({ get: purchases.getLog, set: purchases.setLog });
        let acted: Awaited<ReturnType<SpendPlan['act']>>;
        try {
          const fresh = await runes.readRunes(plan.avatar, [plan.ticker]);
          acted = await plan.act({
            fresh: fresh.ok ? fresh.value : null,
            keyAddress: opened.value.address,
            privateKey: opened.value.privateKey,
            mode,
            source: transactions,
            sender: mode === 'live' ? sender : undefined,
            log,
            purchases,
            at: Date.now(),
          });
        } finally {
          opened.value.privateKey.fill(0);
        }
        const { outcome, recordIds } = acted;
        const [recordId, ...alsoRecordIds] = recordIds;
        if (outcome.kind !== 'sent' || sender === undefined || recordId === undefined) {
          show({ kind: 'done', outcome });
          return;
        }

        const { transactionId, uncertain } = outcome;
        plan.onSent();
        show({ kind: 'waiting', transactionId, uncertain });
        const settled = await awaitPurchase({
          planet: plan.avatar.planet,
          sender,
          log,
          recordId,
          alsoRecordIds,
          transactionId,
          sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
          describe: plan.describeFailure,
        });
        show({ kind: 'settled', transactionId, outcome: settled });
        if (settled.kind === 'confirmed') plan.onConfirmed();
        else plan.onUnconfirmed();
      };
      void attempt().finally(() => {
        busy.current = false;
      });
    },
    [plan, keystore, transactions, purchases, sender, runes, mode],
  );

  const reset = useCallback((): void => {
    if (!busy.current) setState({ kind: 'idle' });
  }, []);

  return { state, mode, hasKeystore: keystore?.get() != null, run, reset };
};
