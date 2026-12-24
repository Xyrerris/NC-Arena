/**
 * Runs the enhancement of one level (ADR-0056), as `usePurchaseAttempt` runs a purchase: the
 * passphrase is an argument, the key is cleared as soon as it has signed, and only an attempt that
 * resolved to `live` is handed the thing that can send.
 *
 * What the avatar has is read again after the passphrase and before the signature.
 */

import { useCallback, useEffect, useRef, useState } from 'react';

import { openKeystore, parseKeystore } from '@/core/common/keystore';
import {
  awaitPurchase,
  deriveActionId,
  deriveRecordId,
  type AwaitOutcome,
} from '@/core/common/purchaseFlow';
import { purchaseLogOver } from '@/core/common/purchaseLog';
import { resolveMode, type PurchaseMode } from '@/core/common/purchasePolicy';
import {
  describeEnhanceFailure,
  runEnhancement,
  type EnhanceOutcome,
  type RuneStep,
} from '@/core/common/runeEnhancement';
import { useArenaData } from '@/core/data';
import type { ViewerAvatar } from '@/core/model';

import { runesStrings as words } from './strings';

export type EnhanceState =
  | { readonly kind: 'idle' | 'working' }
  | { readonly kind: 'problem'; readonly message: string }
  | { readonly kind: 'done'; readonly outcome: EnhanceOutcome }
  | { readonly kind: 'waiting'; readonly transactionId: string; readonly uncertain: boolean }
  | {
      readonly kind: 'settled';
      readonly transactionId: string;
      readonly outcome: AwaitOutcome;
    };

export interface Enhance {
  readonly state: EnhanceState;
  readonly mode: PurchaseMode;
  readonly hasKeystore: boolean;
  readonly run: (passphrase: string) => void;
}

/** `onEnhanced` is told when the chain has confirmed it, even if the sheet was closed meanwhile. */
export const useEnhance = (
  avatar: ViewerAvatar,
  step: RuneStep,
  onEnhanced: () => void,
): Enhance => {
  const { keystore, transactions, purchases, sender, runes } = useArenaData();
  const mode = resolveMode(purchases?.getMode() ?? null);
  const [state, setState] = useState<EnhanceState>({ kind: 'idle' });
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
      const show = (next: EnhanceState): void => {
        if (mounted.current) setState(next);
      };
      if (
        keystore === undefined ||
        transactions === undefined ||
        purchases === undefined ||
        runes === undefined
      ) {
        show({ kind: 'problem', message: words.enhanceUnavailable });
        return;
      }
      const stored = keystore.get();
      const parsed = stored === null ? null : parseKeystore(stored);
      if (parsed === null || !parsed.ok) {
        show({
          kind: 'problem',
          message: parsed === null ? words.enhanceNoKeystore : parsed.error.message,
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
              opened.error.code === 'WRONG_PASSPHRASE' ? words.enhanceWrong : opened.error.message,
          });
          return;
        }
        const log = purchaseLogOver({ get: purchases.getLog, set: purchases.setLog });
        const at = Date.now();
        const recordId = deriveRecordId(at, Math.random());
        let outcome: EnhanceOutcome;
        try {
          const fresh = await runes.readRunes(avatar, [step.ticker]);
          outcome = await runEnhancement({
            avatar,
            shown: step,
            fresh: fresh.ok ? fresh.value : null,
            limitNcg: purchases.getLimit(),
            keyAddress: opened.value.address,
            mode,
            source: transactions,
            sender: mode === 'live' ? sender : undefined,
            privateKey: opened.value.privateKey,
            log,
            actionId: deriveActionId(`rune ${step.runeId} ${step.from}`, at, Math.random()),
            recordId,
            at,
          });
        } finally {
          opened.value.privateKey.fill(0);
        }
        if (outcome.kind !== 'sent' || sender === undefined) {
          show({ kind: 'done', outcome });
          return;
        }

        const { transactionId, uncertain } = outcome;
        show({ kind: 'waiting', transactionId, uncertain });
        const settled = await awaitPurchase({
          planet: avatar.planet,
          sender,
          log,
          recordId,
          transactionId,
          sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
          describe: describeEnhanceFailure,
        });
        show({ kind: 'settled', transactionId, outcome: settled });
        if (settled.kind === 'confirmed') onEnhanced();
      };
      void attempt().finally(() => {
        busy.current = false;
      });
    },
    [avatar, step, onEnhanced, keystore, transactions, purchases, sender, runes, mode],
  );

  return { state, mode, hasKeystore: keystore?.get() != null, run };
};
