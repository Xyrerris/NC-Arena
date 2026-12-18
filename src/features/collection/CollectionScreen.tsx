/**
 * The collection tracker (ADR-0044): which of the avatar's collections are unlocked, which are
 * only claimed, which the chain disagrees with, and what is left to find.
 *
 * A fixed bar and the three views' tabs; progress, notices, filters and sorts are the header of
 * each view's list and scroll away with it (redesign, Checkpoint 6).
 *
 * **Two sources, one of them fallible.** The numbers come from the last complete chain read,
 * shown with its age; a refresh that fails says so above a list that is still entirely usable,
 * and never blanks it (HANDOFF.md, decision 2, applied here).
 */

import { FlashList } from '@shopify/flash-list';
import { useRouter } from 'expo-router';
import { useCallback, useState, type ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  AppBar,
  EmptyState,
  FilterChip,
  Icon,
  Meter,
  Notice,
  PushedScreen,
  ThemedButton,
  ThemedText,
  UnderlineTabs,
  layout,
  space,
  useTheme,
} from '@/core/design-system';
import type {
  Collection,
  EnhancementCosts,
  EquipmentCatalog,
  OtherItemCatalog,
} from '@/core/collection';
import { useViewerAvatar } from '@/core/data';

import { CollectionRowItem } from './CollectionRow';
import { FilterPanel, useFilterFold, type FilterFold } from './FilterPanel';
import { MarketSheet } from './MarketSheet';
import { OffersView } from './OffersView';
import { SkillMark } from './SkillMark';
import {
  SORT_OPTIONS,
  VIEW_TABS,
  type CollectionHeaderUi,
  type ItemLineUi,
  type RefreshUi,
} from './collectionUiState';
import { collectionStrings as words } from './strings';
import { useCollection, type CollectionController } from './useCollection';
import { useGameSheets } from './useGameSheets';
import { useYouAction } from './useYouAction';

/** No equipment is known: no piece has a market. Held once so the sheet's memo keeps its identity. */
const NO_CATALOG: EquipmentCatalog = new Map();
const NO_OTHERS: OtherItemCatalog = new Map();

export interface CollectionScreenProps {
  /**
   * The collections to track, when the route already has them (a test, or a placeholder). Left
   * out, the screen loads the game's sheets itself through `ArenaData.sheets` and names the
   * equipment; given, it shows exactly this list and bare ids.
   */
  sheet?: readonly Collection[];
  /** True while `sheet` is placeholder data: the screen says so rather than let it pass. */
  sampleData?: boolean;
}

export function CollectionScreen({ sheet, sampleData = false }: CollectionScreenProps) {
  if (sheet !== undefined) {
    return <CollectionBody sheet={sheet} sampleData={sampleData} />;
  }
  return <SheetGate />;
}

/**
 * Fetches the sheets before there is anything to track. Until they are in, the screen is the title
 * and one sentence; a failure says why and offers another try, because without the list there is
 * nothing to show and nothing to fall back to.
 */
function SheetGate() {
  const avatar = useViewerAvatar();
  const loaded = useGameSheets(avatar?.planet ?? 'heimdall');
  const you = useYouAction();

  if (loaded.status === 'ready') {
    return (
      <CollectionBody
        sheet={loaded.sheet}
        catalog={loaded.catalog}
        others={loaded.others}
        costs={loaded.costs}
        sampleData={false}
      />
    );
  }

  return (
    <PushedScreen>
      <AppBar title={words.title} actions={[you]} />
      <View style={styles.centred} testID="collection-sheets-state">
        {loaded.status === 'loading' ? (
          <ThemedText variant="bodyMessage" tone="muted" accessibilityLiveRegion="polite">
            {words.sheetLoading}
          </ThemedText>
        ) : (
          <>
            <Icon name="alert" tone="negative" />
            <ThemedText variant="bodyMessage" tone="negative" align="center">
              {loaded.reason === 'OFFLINE'
                ? words.sheetFailedOffline
                : loaded.reason === 'MALFORMED'
                  ? words.sheetMalformed
                  : words.sheetFailedOther}
            </ThemedText>
            <ThemedButton
              label={words.sheetRetry}
              onPress={loaded.retry}
              testID="collection-sheets-retry"
            />
          </>
        )}
      </View>
    </PushedScreen>
  );
}

function CollectionBody({
  sheet,
  catalog,
  others,
  costs,
  sampleData,
}: {
  sheet: readonly Collection[];
  catalog?: EquipmentCatalog;
  others?: OtherItemCatalog;
  costs?: EnhancementCosts | null;
  sampleData: boolean;
}) {
  const controller = useCollection(sheet, catalog, others);
  const router = useRouter();
  const openViewer = useCallback(() => router.push('/you/avatar'), [router]);
  const you = useYouAction();
  // Which collection's market sheet is open, if any. Held here and not in the controller: it is
  // a screen's own modal state, and the sheet reads the market by itself.
  const [marketId, setMarketId] = useState<number | null>(null);
  const closeMarket = useCallback(() => setMarketId(null), []);
  const fold = useFilterFold();
  const marketCollection =
    marketId === null ? undefined : sheet.find((collection) => collection.id === marketId);

  // An element, not a component: each view's list takes it as its header.
  const header = <CollectionHeader controller={controller} fold={fold} sampleData={sampleData} />;

  return (
    <PushedScreen>
      <AppBar title={words.title} actions={[you]} />

      {controller.avatar === null ? (
        <EmptyState
          testID="collection-no-avatar"
          icon="users"
          title={words.noAvatarTitle}
          message={words.noAvatarBody}
          action={{
            label: words.noAvatarAction,
            primary: true,
            onPress: openViewer,
            testID: 'collection-open-viewer',
          }}
        />
      ) : (
        <>
          <UnderlineTabs
            tabs={VIEW_TABS}
            selected={controller.view}
            onSelect={controller.onView}
            accessibilityLabel={words.viewsA11y}
            testID="collection-views"
          />
          {controller.view === 'COLLECTIONS' ? (
            <CollectionList controller={controller} header={header} onMarket={setMarketId} />
          ) : controller.view === 'ITEMS' ? (
            <ItemList controller={controller} header={header} />
          ) : (
            <OffersView
              header={header}
              controller={controller}
              sheet={sheet}
              catalog={catalog ?? NO_CATALOG}
              others={others ?? NO_OTHERS}
              costs={costs ?? null}
              planet={controller.avatar.planet}
            />
          )}
          {marketCollection === undefined ? null : (
            <MarketSheet
              key={marketCollection.id}
              collection={marketCollection}
              catalog={catalog ?? NO_CATALOG}
              others={others ?? NO_OTHERS}
              planet={controller.avatar.planet}
              onClose={closeMarket}
            />
          )}
        </>
      )}
    </PushedScreen>
  );
}

function CollectionHeader({
  controller,
  fold,
  sampleData,
}: {
  controller: CollectionController;
  fold: FilterFold;
  sampleData: boolean;
}) {
  const { header, refresh } = controller;
  return (
    <View>
      <View style={styles.status}>
        {sampleData ? (
          <Notice text={words.sampleNote} tone="accent" testID="collection-sample-note" />
        ) : null}

        <Progress header={header} />
        <ThemedText variant="bodySmall" tone="muted" testID="collection-read-label">
          {header.readLabel}
        </ThemedText>
        {header.unknownNote === null ? null : (
          // A caveat on the figures, not a failure: `warning`, which CHECKPOINT_5 gives to stale data and soft failures (R3).
          <Notice text={header.unknownNote} tone="warning" testID="collection-unknown-note" />
        )}
        <RefreshLine refresh={refresh} onRetry={controller.onRefresh} />
        {controller.inventoryNote === null ? null : (
          <Notice
            text={controller.inventoryNote.text}
            tone={controller.inventoryNote.tone}
            live
            testID="collection-inventory-note"
          />
        )}
      </View>

      <FilterPanel controller={controller} fold={fold} />

      {controller.view === 'COLLECTIONS' ? (
        <View style={styles.sorting}>
          <View style={styles.chips}>
            {SORT_OPTIONS.map((option) => (
              <FilterChip
                key={option.sort}
                label={option.label}
                selected={controller.sort === option.sort}
                onPress={() => controller.onSort(option.sort)}
                testID={`collection-sort-${option.sort}`}
              />
            ))}
          </View>
          {controller.rows.some((row) => row.items.some((item) => item.needsSkill)) ? (
            <View style={styles.legend} testID="collection-skill-legend">
              <SkillMark shown />
              <ThemedText variant="bodySmall" tone="muted" style={styles.legendText}>
                {words.skillLegend}
              </ThemedText>
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

function Progress({ header }: { header: CollectionHeaderUi }) {
  const total = header.unlocked + header.open;
  return (
    <View style={styles.progress}>
      <ThemedText variant="titleMedium" tone="primary" testID="collection-progress">
        {header.progressLabel}
      </ThemedText>
      {total === 0 ? null : (
        <Meter fraction={header.unlocked / total} accessibilityLabel={header.progressA11y} />
      )}
    </View>
  );
}

function RefreshLine({ refresh, onRetry }: { refresh: RefreshUi; onRetry: () => void }) {
  if (refresh.kind === 'idle') return null;
  if (refresh.kind === 'running') {
    return <Notice text={words.reading} tone="accent" live testID="collection-refreshing" />;
  }
  if (refresh.kind === 'noState') {
    return <Notice text={words.noState} testID="collection-no-state" />;
  }
  return (
    <Notice
      text={refresh.message}
      tone="negative"
      live
      testID="collection-refresh-error"
      action={{
        label: words.retry,
        accessibilityLabel: words.retryA11y,
        onPress: onRetry,
        testID: 'collection-retry',
      }}
    />
  );
}

function CollectionList({
  controller,
  header,
  onMarket,
}: {
  controller: CollectionController;
  header: ReactElement;
  onMarket: (collectionId: number) => void;
}) {
  return (
    <FlashList
      data={controller.rows}
      extraData={`${controller.filter}-${controller.sort}-${controller.filtersChanged}`}
      // Pull-to-refresh reads the chain again, as it syncs the roster.
      refreshing={controller.refresh.kind === 'running'}
      onRefresh={controller.onRefresh}
      keyExtractor={(row) => row.key}
      renderItem={({ item }) => (
        <CollectionRowItem row={item} onAction={controller.onTick} onMarket={onMarket} />
      )}
      ListHeaderComponent={header}
      ListEmptyComponent={
        <EmptyState
          inline
          testID="collection-empty"
          title={words.emptyFilterTitle}
          message={words.emptyFilterBody}
        />
      }
      // A filter that empties the list must not scroll its own panel away.
      maintainVisibleContentPosition={KEEP_OFFSET}
      contentContainerStyle={styles.list}
      testID="collection-list"
    />
  );
}

function ItemList({
  controller,
  header,
}: {
  controller: CollectionController;
  header: ReactElement;
}) {
  const narrowed = controller.stats.size > 0;
  return (
    <FlashList
      data={controller.itemLines}
      keyExtractor={(line) => line.key}
      getItemType={(line) => line.kind}
      renderItem={({ item }) => <ItemLine line={item} />}
      ListHeaderComponent={
        <View>
          {header}
          {controller.unlistedSlots === 0 ? null : (
            <View style={styles.itemHeading}>
              <ThemedText variant="bodySmall" tone="muted" testID="collection-unlisted-note">
                {words.unlistedNote(controller.unlistedSlots)}
              </ThemedText>
            </View>
          )}
        </View>
      }
      ListEmptyComponent={
        <EmptyState
          inline
          testID="collection-items-empty"
          title={narrowed ? words.emptyFilterTitle : words.emptyItemsTitle}
          message={narrowed ? words.emptyFilterBody : words.emptyItemsBody}
        />
      }
      maintainVisibleContentPosition={KEEP_OFFSET}
      contentContainerStyle={styles.list}
      testID="collection-item-list"
    />
  );
}

function ItemLine({ line }: { line: ItemLineUi }) {
  const { color } = useTheme();
  if (line.kind === 'heading') {
    return (
      <View style={styles.itemHeading}>
        <ThemedText variant="labelSmall" tone="accent" accessibilityRole="header">
          {line.text}
        </ThemedText>
      </View>
    );
  }
  return (
    <View
      style={[styles.itemLine, { borderBottomColor: color.divider }]}
      testID={`collection-item-${line.itemId}`}
    >
      <ThemedText variant="bodyMedium" tone="primary">
        {line.text}
      </ThemedText>
      {line.detail === undefined ? null : (
        <ThemedText variant="bodySmall" tone="muted">
          {line.detail}
        </ThemedText>
      )}
    </View>
  );
}

const KEEP_OFFSET = { disabled: true } as const;

const styles = StyleSheet.create({
  status: { paddingHorizontal: layout.screenGutter, paddingVertical: space[10], gap: space[6] },
  progress: { gap: space[8] },
  sorting: { paddingHorizontal: layout.screenGutter, paddingVertical: space[6] },
  chips: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space[8], rowGap: space[4] },
  legend: { flexDirection: 'row', alignItems: 'center', gap: space[6] },
  legendText: { flex: 1 },
  list: { paddingBottom: space[40] },
  centred: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: layout.screenGutter,
    paddingVertical: space[20],
    gap: space[12],
  },
  itemHeading: { paddingHorizontal: layout.screenGutter, paddingTop: space[16] },
  itemLine: {
    paddingHorizontal: layout.screenGutter,
    paddingVertical: space[8],
    minHeight: layout.minTouchTarget,
    justifyContent: 'center',
    borderBottomWidth: 1,
  },
});
