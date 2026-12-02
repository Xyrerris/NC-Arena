/**
 * The card a listing opens before anyone buys it (ADR-0044, "Next: buying", step A).
 *
 * It re-reads the offer, shows the price, the balance and what the buy would leave. The sheet that
 * holds it is titled "Before buying"; what to press, and in live mode the pinned action, belong to
 * `PurchaseTry`. The view-model (`purchaseCardState`) decides every sentence; this only lays them out.
 */

import { StyleSheet, View } from 'react-native';

import type { MarketListing } from '@/core/common';
import type { Planet } from '@/core/model';
import { StatusLine, ThemedButton, ThemedText, space } from '@/core/design-system';

import { shortSeller, type MarketPiece } from './marketUiState';
import { toPurchaseCardUi } from './purchaseCardState';
import { PurchaseTry } from './PurchaseTry';
import { collectionStrings as words } from './strings';
import { usePurchaseCheck } from './usePurchaseCheck';

export interface PurchaseCardProps {
  planet: Planet;
  piece: MarketPiece;
  listing: MarketListing;
  onBack: () => void;
  /** Told once when the chain has confirmed the purchase of this listing. */
  onBought?: (productId: string) => void;
}

export function PurchaseCard({ planet, piece, listing, onBack, onBought }: PurchaseCardProps) {
  const check = usePurchaseCheck(planet, listing);
  const ui = toPurchaseCardUi(check, piece);

  return (
    <View style={styles.card} testID="purchase-card">
      <ThemedText variant="bodyMedium" tone="body">
        {piece.label}
      </ThemedText>

      {ui.message === null ? null : (
        <StatusLine
          kind={ui.status === 'checking' ? 'accent' : 'negative'}
          live
          testID={`purchase-${ui.status}`}
        >
          {ui.message}
        </StatusLine>
      )}

      {ui.offer === null ? null : (
        <View style={styles.block}>
          <ThemedText variant="titleMedium" tone="primary" testID="purchase-price">
            {ui.offer.price}
          </ThemedText>
          {ui.offer.detail === null ? null : (
            <ThemedText variant="bodySmall" tone="muted" testID="purchase-lot">
              {ui.offer.detail}
            </ThemedText>
          )}
          <ThemedText variant="bodySmall" tone="muted">
            {words.listingSeller(shortSeller(listing.sellerAvatarAddress))}
          </ThemedText>
          {ui.offer.countNote === null ? null : (
            <ThemedText variant="bodyMedium" tone="body" testID="purchase-count">
              {ui.offer.countNote}
            </ThemedText>
          )}
          <ThemedText variant="bodyMedium" tone="body" testID="purchase-sentence">
            {ui.offer.sentence}
          </ThemedText>
        </View>
      )}

      {ui.balanceLine === null ? null : (
        <View style={styles.block}>
          <ThemedText variant="bodyMedium" tone="body" testID="purchase-balance">
            {ui.balanceLine}
          </ThemedText>
          {ui.afterLine === null ? null : ui.enough === 'short' ? (
            <StatusLine kind="negative" testID="purchase-after">
              {ui.afterLine}
            </StatusLine>
          ) : (
            <ThemedText variant="bodySmall" tone="muted" testID="purchase-after">
              {ui.afterLine}
            </ThemedText>
          )}
        </View>
      )}

      {check.kind === 'ready' ? (
        <PurchaseTry
          planet={planet}
          shown={listing}
          label={piece.label}
          check={check}
          onBack={onBack}
          onBought={onBought}
        />
      ) : (
        <View style={styles.row}>
          <ThemedButton
            label={words.purchaseBack}
            accessibilityLabel={words.purchaseBackA11y}
            variant="quiet"
            onPress={onBack}
            testID="purchase-back"
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: space[8] },
  block: { gap: space[2] },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[8] },
});
