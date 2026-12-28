/** Runs the enhancement of the chosen levels (ADR-0056, ADR-0058). */

import { useMemo } from 'react';

import { deriveActionId, deriveRecordId } from '@/core/common/purchaseFlow';
import {
  describeEnhanceFailure,
  runEnhancement,
  type RuneStep,
} from '@/core/common/runeEnhancement';
import type { ViewerAvatar } from '@/core/model';

import type { Settling } from './settling';
import { useSpend, type Spend, type SpendPlan } from './useSpend';

export const useEnhance = (avatar: ViewerAvatar, step: RuneStep, settling: Settling): Spend => {
  const plan = useMemo<SpendPlan>(
    () => ({
      avatar,
      ticker: step.ticker,
      describeFailure: describeEnhanceFailure,
      onSent: () => settling.sent(step.runeId),
      onConfirmed: () =>
        settling.confirmed(
          step.runeId,
          (held) => (held.levels.get(step.runeId) ?? 0) >= step.from + step.levels,
          Date.now(),
        ),
      onUnconfirmed: () => settling.dropped(step.runeId),
      act: async ({ purchases, ...tools }) => {
        const recordId = deriveRecordId(tools.at, Math.random());
        const outcome = await runEnhancement({
          ...tools,
          avatar,
          shown: step,
          limitNcg: purchases.getLimit(),
          actionId: deriveActionId(`rune ${step.runeId} ${step.from}`, tools.at, Math.random()),
          recordId,
        });
        return { outcome, recordIds: [recordId] };
      },
    }),
    [avatar, step, settling],
  );
  return useSpend(plan);
};
