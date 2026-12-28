/** Buys the lots of one order in one payment (ADR-0057), each read again on the chain first. */

import { useMemo } from 'react';

import { deriveActionId, deriveRecordId } from '@/core/common/purchaseFlow';
import {
  describeStoneFailure,
  orderStones,
  runStonePurchase,
  type StoneOrder,
} from '@/core/common/stoneBuying';
import { useArenaData } from '@/core/data';
import type { ViewerAvatar } from '@/core/model';

import type { Settling } from './settling';
import { useSpend, type Spend, type SpendPlan } from './useSpend';

export const useBuyStones = (
  avatar: ViewerAvatar,
  order: StoneOrder,
  onBought: (productIds: readonly string[]) => void,
  /** Lots that were sold, or not what they seemed: nothing was bought. */
  onGone: (productIds: readonly string[]) => void,
  settling: Settling,
): Spend => {
  const { stoneOffers } = useArenaData();
  const plan = useMemo<SpendPlan>(() => {
    const productIds = order.lots.map((lot) => lot.productId);
    return {
      avatar,
      ticker: order.ticker,
      describeFailure: describeStoneFailure,
      onSent: () => settling.sent(order.runeId),
      onConfirmed: () => {
        onBought(productIds);
        const expected = order.held + orderStones(order.lots);
        settling.confirmed(
          order.runeId,
          (held) => (held.stones.get(order.ticker) ?? 0) >= expected,
          Date.now(),
        );
      },
      onUnconfirmed: () => settling.dropped(order.runeId),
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
  }, [avatar, order, onBought, onGone, settling, stoneOffers]);
  return useSpend(plan);
};
