/**
 * The card a listing opens before anyone buys it (ADR-0044, "Next: buying", step A).
 *
 * It re-reads the offer, shows the price, the balance and what the buy would leave. The sheet that
 * holds it is titled "Before buying"; what to press, and in live mode the pinned action, belong to
 * `PurchaseTry`. The view-model (`purchaseCardState`) decides every sentence; this only lays them out.
 */

import { StyleSheet, View } from 'react-native';

import type { MarketListing } from '@/core/common';
import { limitRefusal } from '@/core/common/purchasePolicy';
import { useArenaData } from '@/core/data';
import type { Planet } from '@/core/model';
import { StatusLine, ThemedButton, ThemedText, space } from '@/core/design-system';

import { listingFacts, purchaseStrings } from '@/core/purchase';
import type { MarketPiece } from './marketUiState';
import { toPurchaseCardUi } from './purchaseCardState';
import { PurchaseTry } from './PurchaseTry';
import { collectionStrings as words } from './strings';
import { usePurchaseCheck } from './usePurchaseCheck';

export interface PurchaseCardProps {
  planet: Planet;
  piece: MarketPiece;
  listing: MarketListing;
  onBack: () => void;
  /** Said under the offer: what the level it is sold at means for the piece (a raised offer). */
  note?: string;
  /** Leaves for the page where the limits and the keystore are set; given by whoever holds the sheet. */
  onOpenYou?: () => void;
  /** Told once when the chain has confirmed the purchase of this listing. */
  onBought?: (productId: string) => void;
}

export function PurchaseCard({
  planet,
  piece,
  listing,
  onBack,
  note,
  onOpenYou,
  onBought,
}: PurchaseCardProps) {
  const check = usePurchaseCheck(planet, listing);
  const ui = toPurchaseCardUi(check, piece);
  const { purchases } = useArenaData();
  // Said, and nothing offered, before a passphrase is asked for a purchase that would be refused.
  const overLimit =
    check.kind === 'ready' && purchases !== undefined
      ? limitRefusal(check.listing.price, purchases.getLimit())
      : null;

  return (
    <View style={styles.card} testID="purchase-card">
      <ThemedText variant="titleMedium" tone="primary" testID="purchase-name">
        {piece.label}
      </ThemedText>

      {note === undefined ? null : (
        <ThemedText variant="bodySmall" tone="muted" testID="purchase-note">
          {note}
        </ThemedText>
      )}

      {ui.message === null ? null : (
        <StatusLine
          kind={ui.status === 'checking' ? 'neutral' : 'negative'}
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
            {listingFacts(listing)}
          </ThemedText>
          {ui.offer.countNote === null ? null : (
            <ThemedText variant="bodyMedium" tone="body" testID="purchase-count">
              {ui.offer.countNote}
            </ThemedText>
          )}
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

      {overLimit === null ? null : (
        <StatusLine kind="negative" live testID="purchase-limit">
          {overLimit.message}
        </StatusLine>
      )}

      {check.kind === 'ready' && overLimit === null ? (
        <PurchaseTry
          planet={planet}
          shown={listing}
          label={piece.label}
          check={check}
          onBack={onBack}
          onOpenYou={onOpenYou}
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
          {overLimit?.code === 'NO_LIMIT' && onOpenYou !== undefined ? (
            <ThemedButton
              label={purchaseStrings.openYou}
              variant="secondary"
              onPress={onOpenYou}
              testID="purchase-open-you"
            />
          ) : null}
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
