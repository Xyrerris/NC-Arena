/** What the enhancement sheet says and which of its controls are there, as plain values. */

import { statFormatter, type AvatarRunes } from '@/core/common';
import type { RuneStep } from '@/core/common/runeEnhancement';
import { formatNcg, shortTransactionId } from '@/core/purchase';

import { runesStrings as words } from './strings';
import type { EnhanceState } from './useEnhance';

const amounts = (stones: number, crystal: number, ncg: number, step: RuneStep): string =>
  [
    words.enhanceStones(statFormatter.exact(stones)),
    step.crystal === 0 ? null : words.crystal(statFormatter.exact(crystal)),
    step.ncg === 0 ? null : words.ncg(formatNcg(ncg)),
  ]
    .filter((part) => part !== null)
    .join(' · ');

export const costOf = (step: RuneStep): string =>
  amounts(step.stones, step.crystal, step.ncg, step);

export const leftAfter = (step: RuneStep, held: AvatarRunes): string =>
  amounts(
    (held.stones.get(step.ticker) ?? 0) - step.stones,
    held.crystal - step.crystal,
    held.ncg - step.ncg,
    step,
  );

export interface EnhanceStatus {
  readonly tone: 'neutral' | 'accent' | 'negative';
  readonly text: string | null;
  /** Another press makes sense: nothing is on its way, done, or of unknown fate. */
  readonly open: boolean;
}

export function describeEnhance(state: EnhanceState, step: RuneStep): EnhanceStatus {
  switch (state.kind) {
    case 'idle':
      return { tone: 'neutral', text: null, open: true };
    case 'working':
      return { tone: 'neutral', text: words.enhanceWorking, open: false };
    case 'problem':
      return { tone: 'negative', text: state.message, open: true };
    case 'waiting': {
      const id = shortTransactionId(state.transactionId);
      return {
        tone: 'neutral',
        text: state.uncertain ? words.enhanceUncertain(id) : words.enhanceSent(id),
        open: false,
      };
    }
    case 'settled': {
      const id = shortTransactionId(state.transactionId);
      const { outcome } = state;
      if (outcome.kind === 'confirmed') {
        return { tone: 'accent', text: words.enhanceDone(step.from + 1, id), open: false };
      }
      return outcome.kind === 'failed'
        ? { tone: 'negative', text: words.enhanceRefused(outcome.reason), open: true }
        : { tone: 'negative', text: words.enhanceUnknown(outcome.message, id), open: false };
    }
    case 'done': {
      const { outcome } = state;
      switch (outcome.kind) {
        case 'refused':
          return {
            tone: 'negative',
            text: outcome.refusal.message,
            open: outcome.refusal.code === 'NOT_READ',
          };
        case 'live-unavailable':
          return { tone: 'negative', text: words.enhanceUnavailable, open: false };
        case 'failed':
          return {
            tone: 'negative',
            text: words.enhanceStopped(outcome.error.stage, outcome.error.message),
            open: true,
          };
        case 'not-accepted':
          return { tone: 'negative', text: words.enhanceNotAccepted(outcome.message), open: true };
        case 'sent':
          return {
            tone: 'neutral',
            text: words.enhanceSent(shortTransactionId(outcome.transactionId)),
            open: false,
          };
        case 'dry-run':
          return {
            tone: 'accent',
            text: words.enhanceSigned(shortTransactionId(outcome.run.transactionId)),
            open: false,
          };
      }
    }
  }
}
