/** What a sheet that spends says of its attempt, and whether another press makes sense. */

import { shortTransactionId } from '@/core/purchase';

import { runesStrings as words } from './strings';
import type { SpendState } from './useSpend';

export interface SpendWords {
  readonly confirmed: (id: string) => string;
  /** Neither done nor failed: what to look at before trying again. */
  readonly unknown: (message: string, id: string) => string;
}

export interface SpendStatus {
  readonly tone: 'neutral' | 'accent' | 'negative';
  readonly text: string | null;
  /** Another press makes sense: nothing is on its way, done, or of unknown fate. */
  readonly open: boolean;
}

export function describeSpend(state: SpendState, own: SpendWords): SpendStatus {
  switch (state.kind) {
    case 'idle':
      return { tone: 'neutral', text: null, open: true };
    case 'working':
      return { tone: 'neutral', text: words.spendWorking, open: false };
    case 'problem':
      return { tone: 'negative', text: state.message, open: true };
    case 'waiting': {
      const id = shortTransactionId(state.transactionId);
      return {
        tone: 'neutral',
        text: state.uncertain ? words.spendUncertain(id) : words.spendSent(id),
        open: false,
      };
    }
    case 'settled': {
      const id = shortTransactionId(state.transactionId);
      const { outcome } = state;
      if (outcome.kind === 'confirmed') {
        return { tone: 'accent', text: own.confirmed(id), open: false };
      }
      return outcome.kind === 'failed'
        ? { tone: 'negative', text: words.spendRefused(outcome.reason), open: true }
        : { tone: 'negative', text: own.unknown(outcome.message, id), open: false };
    }
    case 'done': {
      const { outcome } = state;
      switch (outcome.kind) {
        case 'refused':
          return {
            tone: 'negative',
            text: outcome.refusal.message,
            open: outcome.refusal.code === 'NOT_READ' || outcome.refusal.gone !== undefined,
          };
        case 'live-unavailable':
          return { tone: 'negative', text: words.spendUnavailable, open: false };
        case 'failed':
          return {
            tone: 'negative',
            text: words.spendStopped(outcome.error.stage, outcome.error.message),
            open: true,
          };
        case 'not-accepted':
          return { tone: 'negative', text: words.spendNotAccepted(outcome.message), open: true };
        case 'sent':
          return {
            tone: 'neutral',
            text: words.spendSent(shortTransactionId(outcome.transactionId)),
            open: false,
          };
        case 'dry-run':
          return {
            tone: 'accent',
            text: words.spendSigned(shortTransactionId(outcome.run.transactionId)),
            open: false,
          };
      }
    }
  }
}

/** Whether what is asked may still change: nothing was sent, or the chain refused it. */
export function canChange(state: SpendState): boolean {
  switch (state.kind) {
    case 'idle':
    case 'problem':
      return true;
    case 'done':
      return state.outcome.kind !== 'sent';
    case 'settled':
      return state.outcome.kind === 'failed';
    case 'working':
    case 'waiting':
      return false;
  }
}
