/** Buys the lots of one order in one payment (ADR-0057), each read again on the chain first. */

import { useMemo } from 'react';

import { deriveActionId, deriveRecordId } from '@/core/common/purchaseFlow';
import { describeStoneFailure, runStonePurchase, type StoneOrder } from '@/core/common/stoneBuying';
import { useArenaData } from '@/core/data';
import type { ViewerAvatar } from '@/core/model';

import { useSpend, type Spend, type SpendPlan } from './useSpend';

export const useBuyStones = (
  avatar: ViewerAvatar,
  order: StoneOrder,
  /** Lots that are bought, sold or not what they seemed. */
  onGone: (productIds: readonly string[]) => void,
  onBought: () => void,
): Spend => {
  const { stoneOffers } = useArenaData();
  const plan = useMemo<SpendPlan>(() => {
    const productIds = order.lots.map((lot) => lot.productId);
    return {
      avatar,
      ticker: order.ticker,
      describeFailure: describeStoneFailure,
      onConfirmed: () => {
        onGone(productIds);
        onBought();
      },
      act: async ({ purchases, ...tools }) => {
        const offers = await stoneOffers?.readOffers(avatar.planet, productIds);
        const recordIds = productIds.map(
          (_, i) => `${deriveRecordId(tools.at, Math.random())}-${i}`,
        );
        const outcome = await runStonePurchase({
          ...tools,
          avatar,
          order,
          offers: offers?.ok ? offers.value : null,
          limitNcg: purchases.getLimit(),
          batchLimitNcg: purchases.getBatchLimit(),
          actionId: deriveActionId(productIds.join(), tools.at, Math.random()),
          recordIds,
        });
        if (outcome.kind === 'refused' && outcome.refusal.gone !== undefined) {
          onGone(outcome.refusal.gone);
        }
        return { outcome, recordIds };
      },
    };
  }, [avatar, order, onGone, onBought, stoneOffers]);
  return useSpend(plan);
};
