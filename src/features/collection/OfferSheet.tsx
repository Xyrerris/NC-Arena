/**
 * An offer from the offers view, opened in a `Sheet` to be reviewed: the same purchase card the
 * market sheet uses, over the one listing that is the offer.
 *
 * A counted piece can take more than one lot to reach the count. Each lot is its own purchase and
 * is reviewed on its own card, one at a time, so what is bought is always what the card says. The
 * card is `PurchaseCard`'s: it re-reads the offer, shows the price and the balance, and buys only
 * after the passphrase and the confirmation.
 */

import { useRouter } from 'expo-router';
import { useState } from 'react';

import type { Offer } from '@/core/collection';
import type { MarketListing } from '@/core/common';
import type { Planet } from '@/core/model';
import { Sheet, StatusLine, ThemedText } from '@/core/design-system';
import { formatNcg } from '@/core/purchase';

import { ListingRow } from './ListingRow';
import { pieceAsListed, toListingUi, type MarketPiece } from './marketUiState';
import { PurchaseCard } from './PurchaseCard';
import { collectionStrings as words } from './strings';

export interface OfferSheetProps {
  planet: Planet;
  offer: Offer;
  piece: MarketPiece;
  onClose: () => void;
  /** A lot of this offer was bought for real: it is no longer on the market. */
  onBought?: (productId: string) => void;
}

export function OfferSheet({ planet, offer, piece, onClose, onBought }: OfferSheetProps) {
  const router = useRouter();
  const single = offer.picks.length === 1;
  const [reviewing, setReviewing] = useState<MarketListing | null>(
    single ? (offer.picks[0] ?? null) : null,
  );
  // The card says how many the collections ask for in all, which is the offer's, not one lot's.
  // Named at the level it is sold at, and where that is under the target, with the target after it.
  const sold = pieceAsListed(piece, offer.picks[0]);
  const counted: MarketPiece = { ...sold, count: offer.need };
  const raised = offer.fromLevel !== null;
  const raiseNote = raised
    ? words.offersRaiseNote(piece.requirement.level, formatNcg(offer.upgradeNcg))
    : undefined;

  return (
    <Sheet
      title={reviewing !== null ? words.purchaseTitle : words.offersSheetTitle}
      onClose={onClose}
      close={{
        label: words.offersClose,
        accessibilityLabel: words.offersCloseA11y,
        testID: 'offer-close',
      }}
      testID="offer-sheet"
    >
      {reviewing !== null ? (
        <PurchaseCard
          key={reviewing.productId}
          planet={planet}
          piece={counted}
          listing={reviewing}
          onBack={single ? onClose : () => setReviewing(null)}
          note={raiseNote}
          onOpenYou={() => {
            onClose();
            router.push('/you/wallet');
          }}
          onBought={onBought}
        />
      ) : (
        <>
          <ThemedText variant="bodyMedium" tone="strong">
            {sold.label}
          </ThemedText>
          {raiseNote === undefined ? null : (
            <StatusLine testID="offer-raise-note">{raiseNote}</StatusLine>
          )}
          <ThemedText variant="bodyMedium" tone="body" testID="offer-picks-title">
            {words.offersPicksTitle}
          </ThemedText>
          {offer.picks.map((listing) => {
            const ui = toListingUi(listing);
            return (
              <ListingRow
                key={ui.key}
                price={ui.price}
                detail={ui.detail}
                accessibilityLabel={words.purchaseReviewA11y(ui.a11y)}
                onPress={() => setReviewing(listing)}
                testID={`offer-pick-${ui.key}`}
              />
            );
          })}
        </>
      )}
    </Sheet>
  );
}
