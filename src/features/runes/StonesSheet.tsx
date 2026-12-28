/**
 * Buying the stones a level is missing (ADR-0057): every lot, the total and what is left. Once they
 * are there it leads to the enhancement, which is a payment of its own with its own passphrase.
 */

import { View } from 'react-native';

import { statFormatter } from '@/core/common';
import { orderNcg, orderStones, overLimits, type StoneOrder } from '@/core/common/stoneBuying';
import { useArenaData } from '@/core/data';
import { ThemedButton, ThemedText } from '@/core/design-system';
import type { ViewerAvatar } from '@/core/model';
import { formatNcg } from '@/core/purchase';

import { SpendSheet } from './SpendSheet';
import type { Settling } from './settling';
import { runesStrings as words } from './strings';
import { useBuyStones } from './useBuyStones';

export interface StonesSheetProps {
  avatar: ViewerAvatar;
  order: StoneOrder;
  /** The account's NCG when the sheet was opened. */
  ncg: number;
  onClose: () => void;
  onGone: (productIds: readonly string[]) => void;
  settling: Settling;
  /** Goes on to the enhancement, once the stones have been read on the avatar. */
  onEnhance: (() => void) | null;
}

export function StonesSheet({
  avatar,
  order,
  ncg,
  onClose,
  onGone,
  settling,
  onEnhance,
}: StonesSheetProps) {
  const { purchases } = useArenaData();
  const exact = statFormatter.exact;
  const total = formatNcg(orderNcg(order.lots));
  const stones = exact(orderStones(order.lots));
  return (
    <SpendSheet
      id="stones"
      title={words.stonesTitle}
      closeA11y={words.stonesCloseA11y}
      name={order.runeName}
      spend={useBuyStones(avatar, order, onGone, settling)}
      own={{ confirmed: (id) => words.stonesDone(stones, id), unknown: words.stonesUnknown }}
      cost={words.ncg(total)}
      labels={{
        dry: words.stonesTry,
        live: words.stonesReal,
        confirm: words.stonesConfirm(total),
      }}
      liveNote={words.stonesLiveNote}
      blocked={
        purchases === undefined
          ? null
          : overLimits(order.lots, purchases.getLimit(), purchases.getBatchLimit())
      }
      onClose={onClose}
      after={
        onEnhance === null ? null : (
          <ThemedButton
            label={words.stonesEnhance}
            variant="secondary"
            onPress={onEnhance}
            testID="stones-enhance"
          />
        )
      }
    >
      <ThemedText variant="bodyMedium" tone="strong" testID="stones-total">
        {words.stonesTotal(stones, order.lots.length, total)}
      </ThemedText>
      {order.lots.length === 1 ? null : (
        <View testID="stones-lots">
          {order.lots.map((lot) => (
            <ThemedText key={lot.productId} variant="bodySmall" tone="body">
              {words.stonesLot(exact(lot.quantity), formatNcg(lot.price))}
            </ThemedText>
          ))}
        </View>
      )}
      {order.later === 0 ? null : (
        <ThemedText variant="bodySmall" tone="muted" testID="stones-later">
          {words.stonesLater(order.lots.length, order.later)}
        </ThemedText>
      )}
      <ThemedText variant="bodySmall" tone="muted" testID="stones-left">
        {words.spendLeft(words.ncg(formatNcg(ncg - orderNcg(order.lots))))}
      </ThemedText>
    </SpendSheet>
  );
}
