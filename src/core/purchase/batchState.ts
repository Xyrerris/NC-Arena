/**
 * What the batch sheet says, as plain values (ADR-0044, the cart, step 2b): every sentence for a step
 * or for the end of the batch.
 *
 * The rules of a batch — the ceiling, the money, the order, where it stops — are
 * `core/common/purchaseBatch`'s. This file only words them, and keeps one promise in the wording: a
 * piece whose fate is not known is never described as failed, so the person does not buy it a
 * second time. What goes *into* a batch is the caller's to decide (`BatchPlan`).
 */

import {
  batchTotal,
  type BatchItem,
  type BatchResult,
  type StepOutcome,
} from '../common/purchaseBatch';
import { formatNcg } from './formatNcg';
import { listingFacts } from './listingFacts';
import { shortTransactionId } from './purchaseAttemptState';
import { purchaseStrings as words } from './strings';

export interface BatchPlan {
  /** Every listing to buy, in the order of the offers and of the lots within each. */
  readonly items: readonly BatchItem[];
  /** Selected offers left out because a purchase cannot do them yet (materials, sold in lots). */
  readonly excluded: number;
  /** What the items cost together, in NCG. */
  readonly total: number;
}

/** A plan from the items, with the total worked out the way the batch will spend it. */
export const planOf = (items: readonly BatchItem[], excluded = 0): BatchPlan => ({
  items,
  excluded,
  total: batchTotal(items),
});

export const batchLines = (
  plan: BatchPlan,
): { readonly key: string; readonly text: string; readonly facts: string }[] =>
  plan.items.map((item) => ({
    key: item.key,
    text: `${item.label} · ${formatNcg(item.shown.price)} NCG`,
    facts: listingFacts(item.shown),
  }));

export const totalLine = (plan: BatchPlan): string =>
  words.batchTotalLine(plan.items.length, formatNcg(plan.total));

export const limitLine = (limit: number | null): string =>
  words.batchLimitLine(limit === null ? null : formatNcg(limit));

export interface StepUi {
  readonly tone: 'subtle' | 'accent' | 'negative';
  readonly text: string;
}

export const describeStep = (outcome: StepOutcome): StepUi => {
  switch (outcome.kind) {
    case 'refused':
      return { tone: 'subtle', text: words.batchSkipped(outcome.refusal.message) };
    case 'signed':
      return { tone: 'accent', text: words.batchSigned };
    case 'confirmed':
      return { tone: 'accent', text: words.batchBought(shortTransactionId(outcome.transactionId)) };
    case 'chain-failed':
      return { tone: 'negative', text: words.batchChainFailed(outcome.reason) };
    case 'unknown':
      return {
        tone: 'negative',
        text: words.batchUnknown(outcome.message, shortTransactionId(outcome.transactionId)),
      };
    case 'not-accepted':
      return { tone: 'negative', text: words.batchNotAccepted(outcome.message) };
    case 'problem':
      return { tone: 'negative', text: outcome.message };
  }
};

/** The line that closes the batch: all of it, or where it stopped and what was left alone. */
export const describeResult = (result: BatchResult, dryRun: boolean): StepUi => {
  const done = result.steps.filter(
    (step) => step.outcome.kind === 'signed' || step.outcome.kind === 'confirmed',
  ).length;
  // One group is one payment, so every signed row carries the same id: it is said once, here.
  const signed = result.steps.find((step) => step.outcome.kind === 'signed')?.outcome;
  const groupId = signed?.kind === 'signed' ? shortTransactionId(signed.transactionId) : null;
  if (result.stoppedAt === null) {
    return dryRun
      ? { tone: 'accent', text: words.batchAllDry(done, groupId) }
      : { tone: 'accent', text: words.batchAllBought(done, formatNcg(result.spentNcg)) };
  }
  const spent =
    !dryRun && result.spentNcg > 0 ? ` ${words.batchSpent(formatNcg(result.spentNcg))}` : '';
  return {
    tone: 'negative',
    text: words.batchStopped(result.stoppedAt.item.label, result.notAttempted.length) + spent,
  };
};
