/**
 * The best offer for every piece still to find, across the collections the filters leave.
 *
 * Nothing is read until "Find offers" is pressed (`useBestOffers`): the scope is the filters above,
 * and the person narrows it first. The list is the cheapest first and follows `bestOffers`' order;
 * while the market is being read it can change, and the line above says so. Tapping an offer opens
 * the purchase card over it — this view buys nothing by itself. Prices are what is asked.
 */

import { FlashList, type FlashListRef } from '@shopify/flash-list';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';

import type {
  Offer,
  Collection,
  EnhancementCosts,
  EquipmentCatalog,
  OtherItemCatalog,
} from '@/core/collection';
import {
  EmptyState,
  FilterChip,
  Meter,
  Notice,
  SelectableRow,
  SelectionBar,
  ThemedButton,
  ThemedText,
  layout,
  space,
  useToast,
} from '@/core/design-system';
import type { Planet } from '@/core/model';
import { BatchSheet } from '@/core/purchase/BatchSheet';
import { useNcgBalance } from '@/core/purchase/useNcgBalance';
import type { BatchPlan } from '@/core/purchase';

import { batchPlan, canBatch } from './batchUiState';
import type { CollectionController } from './useCollection';
import { OfferSheet } from './OfferSheet';
import {
  arrangeOffers,
  collectionsById,
  offerLevels,
  offerTargets,
  type OfferSort,
  offersStatus,
  selectionSummary,
  toOfferRow,
} from './offersUiState';
import { collectionStrings as words } from './strings';
import { useBestOffers } from './useBestOffers';

export interface OffersViewProps {
  controller: CollectionController;
  sheet: readonly Collection[];
  catalog: EquipmentCatalog;
  others: OtherItemCatalog;
  /** What raising a piece costs; null when the sheet was not read, and then only exact levels are offers. */
  costs: EnhancementCosts | null;
  planet: Planet;
  /** The screen's progress, notices and filters: this view's list opens with them. */
  header: ReactElement;
}

/** How far down the list is scrolled before the way back to the top is offered. */
const SHOW_TOP_BUTTON_AFTER = 600;

/** What the selection needs and leaves: in the bar below 1.5×, in the batch sheet from there. */
function SelectionLines({ summary }: { summary: ReturnType<typeof selectionSummary> }) {
  return (
    <>
      {summary.units === null ? null : (
        <ThemedText variant="bodySmall" tone="muted" testID="offers-bar-units">
          {summary.units}
        </ThemedText>
      )}
      <ThemedText variant="bodySmall" tone="body" testID="offers-bar-balance">
        {summary.balanceLine}
      </ThemedText>
      {summary.afterLine === null ? null : (
        <ThemedText
          variant="bodySmall"
          tone={summary.enough === 'short' ? 'negative' : 'muted'}
          testID="offers-bar-after"
        >
          {summary.afterLine}
        </ThemedText>
      )}
      {summary.raiseLine === null ? null : (
        <ThemedText variant="bodySmall" tone="body" testID="offers-bar-raise">
          {summary.raiseLine}
        </ThemedText>
      )}
      <ThemedText variant="bodySmall" tone="muted" testID="offers-bar-note">
        {words.offersBarNote}
      </ThemedText>
    </>
  );
}

export function OffersView({
  controller,
  sheet,
  catalog,
  others,
  costs,
  planet,
  header,
}: OffersViewProps) {
  const router = useRouter();
  const { offerIds, holdings } = controller;
  const offerCollections = useMemo(() => collectionsById(sheet, offerIds), [sheet, offerIds]);
  const { targets, unsearchable, toRaise } = useMemo(
    () => offerTargets(offerCollections, holdings, catalog, others, costs !== null),
    [offerCollections, holdings, catalog, others, costs],
  );
  const offers = useBestOffers(planet, targets, costs);
  // The offers above the standard price are left out, counted, and shown at the end on request.
  const [showDear, setShowDear] = useState(false);
  const dearCount = offers.result.overpriced.length;

  const [sort, setSort] = useState<OfferSort>('price');
  const [levelFilter, setLevelFilter] = useState<number | null>(null);
  const [underStandard, setUnderStandard] = useState(false);
  const [farDown, setFarDown] = useState(false);

  const allRows = useMemo(() => {
    const pieces = new Map(targets.map((target) => [target.piece.key, target.piece]));
    const shown = showDear
      ? [...offers.result.offers, ...offers.result.overpriced]
      : offers.result.offers;
    return shown.flatMap((offer) => {
      const piece = pieces.get(offer.key);
      return piece === undefined ? [] : [{ offer, piece, ui: toOfferRow(offer, piece) }];
    });
  }, [targets, offers.result.offers, offers.result.overpriced, showDear]);
  const levels = useMemo(() => offerLevels(allRows), [allRows]);
  // A level a new read no longer has is not a filter any more, rather than an empty list.
  const level = levelFilter !== null && levels.includes(levelFilter) ? levelFilter : null;
  const rows = useMemo(
    () => arrangeOffers(allRows, sort, level, underStandard),
    [allRows, sort, level, underStandard],
  );
  // The row is kept as it was opened: once its piece is bought it leaves the list, and the card
  // that says it went through has to stay until the person closes it.
  const [open, setOpen] = useState<(typeof allRows)[number] | null>(null);
  const listRef = useRef<FlashListRef<(typeof allRows)[number]>>(null);

  // The offers picked for the total. Kept by key and read against the rows as they are now, so an
  // offer that a new read took away leaves the selection with it. Not kept anywhere: prices age.
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const toggle = (key: string): void => {
    setSelected((current) => {
      const next = new Set(current);
      if (!next.delete(key)) next.add(key);
      return next;
    });
  };
  const chosen = rows.filter((row) => selected.has(row.offer.key));
  // The batch as it was when BUY was pressed: as its pieces are bought they leave `chosen`, and the
  // sheet that is showing each piece's fate must not lose its lines under it.
  // The offers in it are kept too, so the sheet's account lines stay about the total it shows.
  const [buying, setBuying] = useState<{
    readonly plan: BatchPlan;
    readonly offers: readonly Offer[];
  } | null>(null);

  // A listing the chain confirmed is gone: out of the offers, and out of the selection, so the
  // next-best offer that takes its place is not bought by a tick that was meant for the one before.
  const bought = (productId: string): void => {
    offers.markSold(productId);
    const gone = allRows
      .filter((row) => row.offer.picks.some((pick) => pick.productId === productId))
      .map((row) => row.offer.key);
    if (gone.length === 0) return;
    setSelected((current) => {
      const next = new Set(current);
      for (const key of gone) next.delete(key);
      return next;
    });
  };
  const balance = useNcgBalance(planet, chosen.length > 0);
  const summary =
    chosen.length === 0
      ? null
      : selectionSummary(
          chosen.map((r) => r.offer),
          balance,
        );

  const told = offersStatus({
    phase: offers.phase,
    total: offers.total,
    done: offers.done,
    offers: offers.result.offers.length,
    withoutOffer: offers.result.withoutOffer.length,
  });
  // A finished read is told once, as a toast; while it runs, or when it stopped, the line stays.
  const toast = useToast('offers-toast');
  const phase = offers.phase;
  const { show } = toast;
  useEffect(() => {
    if (phase === 'done' && told !== null) show(told);
  }, [phase, told, show]);
  const status = phase === 'done' ? null : told;

  const nothingToFind = targets.length === 0 && unsearchable === 0 && toRaise === 0;

  const listHeader = (
    <View>
      {header}
      {nothingToFind ? null : (
        <View style={styles.header}>
          <ThemedText variant="bodySmall" tone="muted" testID="offers-intro">
            {words.offersIntro(targets.length, offerCollections.length)}
          </ThemedText>
          {holdings === null ? (
            <Notice text={words.offersNoInventory} tone="negative" testID="offers-no-inventory" />
          ) : null}
          {toRaise === 0 ? null : (
            // Prose, not an action or a state: neutral, as green is kept for the filled action and the selected tab (R4).
            <Notice text={words.offersToRaise(toRaise)} testID="offers-to-raise" />
          )}
          {unsearchable === 0 ? null : (
            <Notice text={words.offersUnsearchable(unsearchable)} testID="offers-unsearchable" />
          )}

          <View style={styles.actions}>
            {offers.phase === 'running' ? (
              <ThemedButton
                label={words.offersStop}
                accessibilityLabel={words.offersStopA11y}
                variant="secondary"
                onPress={offers.stop}
                testID="offers-stop"
              />
            ) : (
              // Filled only before the first read: after it, the filled action is Buy.
              <ThemedButton
                label={offers.phase === 'idle' ? words.offersFind : words.offersAgain}
                accessibilityLabel={
                  offers.phase === 'idle' ? words.offersFindA11y : words.offersAgainA11y
                }
                variant={offers.phase === 'idle' ? 'primary' : 'secondary'}
                disabled={targets.length === 0}
                onPress={offers.start}
                testID="offers-find"
              />
            )}
          </View>

          {offers.phase === 'running' && offers.total > 0 ? (
            <Meter
              fraction={offers.done / offers.total}
              accessibilityLabel={words.offersProgressA11y(offers.done, offers.total)}
              testID="offers-progress"
            />
          ) : null}
          {status === null ? null : (
            <Notice text={status} tone="accent" live testID="offers-status" />
          )}
          {allRows.length === 0 ? null : (
            <View style={styles.chips}>
              <FilterChip
                label={words.offersSortPrice}
                accessibilityLabel={words.offersSortPriceA11y}
                selected={sort === 'price'}
                onPress={() => setSort('price')}
                testID="offers-sort-price"
              />
              <FilterChip
                label={words.offersSortLevel}
                accessibilityLabel={words.offersSortLevelA11y}
                selected={sort === 'level'}
                onPress={() => setSort('level')}
                testID="offers-sort-level"
              />
              <FilterChip
                label={words.offersSortSaving}
                accessibilityLabel={words.offersSortSavingA11y}
                selected={sort === 'saving'}
                onPress={() => setSort('saving')}
                testID="offers-sort-saving"
              />
              <FilterChip
                label={words.offersUnderStandard}
                accessibilityLabel={words.offersUnderStandardA11y}
                selected={underStandard}
                onPress={() => setUnderStandard((now) => !now)}
                testID="offers-under-standard"
              />
            </View>
          )}
          {levels.length < 2 ? null : (
            <View style={styles.chips}>
              <FilterChip
                label={words.offersLevelAll}
                accessibilityLabel={words.offersLevelAllA11y}
                selected={level === null}
                onPress={() => setLevelFilter(null)}
                testID="offers-level-all"
              />
              {levels.map((value) => (
                <FilterChip
                  key={value}
                  label={words.offersLevelChip(value)}
                  accessibilityLabel={words.offersLevelChipA11y(value)}
                  selected={level === value}
                  onPress={() => setLevelFilter(value)}
                  testID={`offers-level-${value}`}
                />
              ))}
            </View>
          )}
          {underStandard && allRows.length > 0 && rows.length === 0 ? (
            <Notice text={words.offersUnderStandardNone} testID="offers-under-standard-none" />
          ) : null}
          {dearCount === 0 ? null : (
            <Notice
              text={words.offersOverpriced(dearCount, showDear)}
              testID="offers-overpriced"
              action={{
                label: showDear ? words.offersOverpricedHide : words.offersOverpricedShow,
                accessibilityLabel: showDear
                  ? words.offersOverpricedHideA11y
                  : words.offersOverpricedShowA11y,
                onPress: () => setShowDear((now) => !now),
                testID: 'offers-overpriced-toggle',
              }}
            />
          )}
          {offers.failed > 0 && offers.phase !== 'running' ? (
            <Notice
              text={words.offersFailed(offers.failed)}
              tone="negative"
              testID="offers-failed"
              action={{
                label: words.offersRetryFailed,
                accessibilityLabel: words.offersRetryFailedA11y,
                onPress: offers.retryFailed,
                testID: 'offers-retry-failed',
              }}
            />
          ) : null}
        </View>
      )}
    </View>
  );

  return (
    <View style={styles.fill}>
      <View style={styles.fill}>
        <FlashList
          ref={listRef}
          onScroll={(event) => {
            const down = event.nativeEvent.contentOffset.y > SHOW_TOP_BUTTON_AFTER;
            setFarDown((current) => (current === down ? current : down));
          }}
          scrollEventThrottle={100}
          data={nothingToFind ? [] : rows}
          extraData={selected}
          keyExtractor={(row) => row.offer.key}
          renderItem={({ item }) => {
            const isSelected = selected.has(item.offer.key);
            return (
              <SelectableRow
                title={item.ui.title}
                price={item.ui.price}
                lines={[{ text: item.ui.detail }]}
                accessibilityLabel={words.purchaseReviewA11y(item.ui.a11y)}
                onPress={() => setOpen(item)}
                opens
                testID={`offer-row-${item.offer.key}`}
                priceTestID={`offer-price-${item.offer.key}`}
                toggle={{
                  label: isSelected ? words.offersSelected : words.offersSelect,
                  accessibilityLabel: isSelected
                    ? words.offersUnselectA11y(item.piece.label)
                    : words.offersSelectA11y(item.piece.label),
                  selected: isSelected,
                  onPress: () => toggle(item.offer.key),
                  testID: `offer-select-${item.offer.key}`,
                }}
              />
            );
          }}
          ListHeaderComponent={listHeader}
          ListEmptyComponent={
            nothingToFind ? (
              <EmptyState
                inline
                testID="offers-empty"
                title={words.offersNothingToFind}
                message={words.offersNothingToFindBody}
              />
            ) : null
          }
          // A sort or a level must not scroll the controls that made it off the screen.
          maintainVisibleContentPosition={KEEP_OFFSET}
          contentContainerStyle={styles.list}
          testID="offers-list"
        />
        {farDown ? (
          <View style={styles.toTop}>
            <ThemedButton
              label={words.offersToTop}
              accessibilityLabel={words.offersToTopA11y}
              variant="secondary"
              onPress={() => listRef.current?.scrollToOffset({ offset: 0, animated: true })}
              testID="offers-to-top"
            />
          </View>
        ) : null}
        {toast.host}
      </View>
      {summary === null ? null : (
        <SelectionBar
          testID="offers-bar"
          title={summary.title}
          confirm={{
            label: words.offersBuySelection,
            accessibilityLabel: words.offersBuySelectionA11y,
            onPress: () =>
              setBuying({
                plan: batchPlan(chosen),
                offers: chosen.map((row) => row.offer).filter(canBatch),
              }),
            testID: 'offers-buy',
          }}
          clear={{
            label: words.offersClear,
            accessibilityLabel: words.offersClearA11y,
            onPress: () => setSelected(new Set()),
            testID: 'offers-clear',
          }}
        >
          <SelectionLines summary={summary} />
        </SelectionBar>
      )}
      {buying === null ? null : (
        <BatchSheet
          planet={planet}
          plan={buying.plan}
          barLines={<SelectionLines summary={selectionSummary(buying.offers, balance)} />}
          onClose={() => setBuying(null)}
          onOpenYou={() => {
            setBuying(null);
            router.push('/you/wallet');
          }}
          onBought={bought}
        />
      )}
      {open === null ? null : (
        <OfferSheet
          key={open.offer.key}
          planet={planet}
          offer={open.offer}
          piece={open.piece}
          onClose={() => setOpen(null)}
          onBought={bought}
        />
      )}
    </View>
  );
}

const KEEP_OFFSET = { disabled: true } as const;

const styles = StyleSheet.create({
  list: { paddingBottom: space[40] },
  header: { paddingHorizontal: layout.screenGutter, paddingTop: space[10], gap: space[8] },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[8] },
  chips: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space[8], rowGap: space[4] },
  fill: { flex: 1 },
  // Its own row under the list, not laid over it: over it, it covered a row's Select button (W8).
  toTop: {
    alignItems: 'flex-end',
    paddingHorizontal: layout.screenGutter,
    paddingVertical: space[8],
  },
});
