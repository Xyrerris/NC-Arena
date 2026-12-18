/**
 * What is on sale for the pieces of one collection (ADR-0044, "Next: buying").
 *
 * A bottom sheet (`Sheet`) over the collections list: the pieces of the collection as chips with how
 * many listings each has, and under them the chosen piece's cheapest offers. A collection of one
 * piece has one chip's worth of choice, so it is shown as a heading and not as a control. Nothing
 * here buys: a row is a price, a combat point and a seller, and the listing already carries what a
 * purchase will need to find it again. A row opens its purchase card in the same sheet, which then
 * takes the title "Before buying" and, in live mode, pins its action in the footer.
 *
 * The scan is a count while it runs, never a bar: the market service does not say how many
 * listings an item has, and a bar would have to guess. Prices are what is **asked**, which the
 * sheet says every time it shows them.
 */

import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { Collection, EquipmentCatalog, OtherItemCatalog } from '@/core/collection';
import { statFormatter, timeSince, type MarketListing } from '@/core/common';
import type { Planet } from '@/core/model';
import {
  FilterChip,
  Sheet,
  StatusLine,
  ThemedButton,
  ThemedText,
  space,
} from '@/core/design-system';

import { ListingRow } from './ListingRow';
import {
  MAX_SHOWN_LISTINGS,
  cheapestLabel,
  marketPieces,
  toListingUi,
  type MarketPiece,
} from './marketUiState';
import { PurchaseCard } from './PurchaseCard';
import { SkillMark } from './SkillMark';
import { collectionStrings as words } from './strings';
import { useMarketPieces, type PieceState } from './useMarketPieces';

export interface MarketSheetProps {
  collection: Collection;
  catalog: EquipmentCatalog;
  /** Costumes, materials and food. Left out, only equipment has a market to look in. */
  others?: OtherItemCatalog;
  planet: Planet;
  onClose: () => void;
}

/** The count on a piece's chip, or the reason there is none yet. */
const badge = (state: PieceState | undefined): string => {
  switch (state?.kind) {
    case 'ready':
      return ` · ${statFormatter.exact(state.listings.length)}`;
    case 'scanning':
      return ' · …';
    case 'failed':
      return ' · !';
    case 'not-sold':
      return ' · –';
    default:
      return '';
  }
};

export function MarketSheet({ collection, catalog, others, planet, onClose }: MarketSheetProps) {
  const router = useRouter();
  const offered = useMemo(
    () => marketPieces(collection, catalog, others),
    [collection, catalog, others],
  );
  const market = useMarketPieces(planet, offered.pieces);
  const [selectedKey, setSelectedKey] = useState<string | null>(offered.pieces[0]?.key ?? null);
  // The moment the sheet opened, for "read N ago". A sheet lives seconds, not minutes, so the
  // label is not ticked the way the list's is; a scan that ends later reads "just now".
  const [now] = useState(() => Date.now());

  const selected = offered.pieces.find((piece) => piece.key === selectedKey) ?? null;
  const state = selected === null ? undefined : market.states[selected.key];

  // The listing whose purchase card is open, if any. Held here: the card replaces the list in the
  // same sheet, and choosing another piece or going back closes it.
  const [reviewing, setReviewing] = useState<MarketListing | null>(null);
  const card = reviewing !== null && selected !== null;

  const choose = (piece: MarketPiece): void => {
    setSelectedKey(piece.key);
    market.select(piece.key);
  };

  return (
    <Sheet
      title={card ? words.purchaseTitle : words.marketTitle(collection.id)}
      onClose={onClose}
      close={{
        label: words.marketClose,
        accessibilityLabel: words.marketCloseA11y,
        testID: 'market-close',
      }}
      testID="market-sheet"
    >
      {card ? (
        <PurchaseCard
          key={reviewing.productId}
          planet={planet}
          piece={selected}
          listing={reviewing}
          onBack={() => setReviewing(null)}
          onOpenYou={() => {
            onClose();
            router.push('/you/wallet');
          }}
        />
      ) : (
        <>
          {offered.pieces.length > 1 ? (
            <View
              style={styles.chips}
              accessibilityLabel={words.marketPiecesA11y}
              testID="market-pieces"
            >
              {offered.pieces.map((piece, index) => (
                <FilterChip
                  key={piece.key}
                  label={`${piece.needsSkill ? `${piece.label} · with skill` : piece.label}${badge(market.states[piece.key])}`}
                  selected={piece.key === selectedKey}
                  onPress={() => choose(piece)}
                  testID={`market-piece-${index}`}
                />
              ))}
            </View>
          ) : null}

          {selected === null ? null : (
            <View style={styles.pieceHeader}>
              <SkillMark shown={selected.needsSkill} />
              <ThemedText variant="titleSmall" tone="primary" style={styles.pieceName}>
                {selected.label}
              </ThemedText>
              {selected.count > 1 ? (
                <ThemedText variant="bodySmall" tone="accent" testID="market-needs">
                  {words.marketNeeds(selected.count)}
                </ThemedText>
              ) : null}
            </View>
          )}

          <PieceBody
            piece={selected}
            state={state}
            now={now}
            onRetry={() => selected !== null && market.retry(selected.key)}
            onReview={setReviewing}
          />

          {offered.unlisted === 0 ? null : (
            <ThemedText variant="bodySmall" tone="muted" testID="market-unlisted">
              {words.marketUnlisted(offered.unlisted)}
            </ThemedText>
          )}
        </>
      )}
    </Sheet>
  );
}

function PieceBody({
  piece,
  state,
  now,
  onRetry,
  onReview,
}: {
  piece: MarketPiece | null;
  now: number;
  state: PieceState | undefined;
  onRetry: () => void;
  onReview: (listing: MarketListing) => void;
}) {
  if (piece === null || state === undefined) return null;

  switch (state.kind) {
    case 'not-sold':
      return <StatusLine testID="market-not-sold">{words.marketPieceNotSold}</StatusLine>;
    case 'waiting':
      return <StatusLine testID="market-waiting">{words.marketWaiting}</StatusLine>;
    case 'scanning':
      return (
        <StatusLine kind="accent" live testID="market-reading">
          {words.marketReading(statFormatter.exact(state.scanned))}
        </StatusLine>
      );
    case 'failed':
      return (
        <View style={styles.failure}>
          <StatusLine kind="negative" live testID="market-error">
            {state.reason === 'OFFLINE' ? words.marketFailedOffline : words.marketFailedOther}
          </StatusLine>
          <View style={styles.row}>
            <ThemedButton
              label={words.marketRetry}
              accessibilityLabel={words.marketRetryA11y}
              variant="secondary"
              onPress={onRetry}
              testID="market-retry"
            />
          </View>
        </View>
      );
    case 'ready':
      return <Listings state={state} now={now} onReview={onReview} />;
  }
}

function Listings({
  state,
  now,
  onReview,
}: {
  state: Extract<PieceState, { kind: 'ready' }>;
  now: number;
  onReview: (listing: MarketListing) => void;
}) {
  const total = state.listings.length;
  if (total === 0) {
    return (
      <View style={styles.list}>
        <ThemedText variant="bodyMedium" tone="body" testID="market-empty">
          {words.marketNothing}
        </ThemedText>
        <Freshness state={state} now={now} />
      </View>
    );
  }

  const shown = state.listings.slice(0, MAX_SHOWN_LISTINGS);
  const cheapest = shown[0];
  return (
    <View style={styles.list}>
      <ThemedText variant="bodyMedium" tone="strong" testID="market-summary">
        {words.marketSummary(statFormatter.exact(total), total, cheapestLabel(cheapest))}
      </ThemedText>
      <Freshness state={state} now={now} />
      {shown.map((listing) => {
        const ui = toListingUi(listing);
        return (
          <ListingRow
            key={ui.key}
            price={ui.price}
            detail={ui.detail}
            accessibilityLabel={words.purchaseReviewA11y(ui.a11y)}
            onPress={() => onReview(listing)}
            testID={`market-listing-${ui.key}`}
          />
        );
      })}
      {total > shown.length ? (
        <ThemedText variant="bodySmall" tone="muted" testID="market-showing">
          {words.marketShowing(shown.length, statFormatter.exact(total))}
        </ThemedText>
      ) : null}
    </View>
  );
}

function Freshness({ state, now }: { state: Extract<PieceState, { kind: 'ready' }>; now: number }) {
  return (
    <ThemedText variant="bodySmall" tone="muted" testID="market-freshness">
      {words.marketFreshness(statFormatter.exact(state.scanned), timeSince(state.readAt, now))}
    </ThemedText>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space[8] },
  pieceHeader: { flexDirection: 'row', alignItems: 'center', gap: space[6] },
  pieceName: { flex: 1 },
  failure: { gap: space[8] },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[8] },
  list: { gap: space[8] },
});
