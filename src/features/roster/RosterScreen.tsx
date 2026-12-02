/**
 * The roster (ARCHITECTURE.md §1, "Roster"). A fixed bar with the title, the season and the add
 * control; then one list whose header holds the count line, your avatar, search and the three
 * sort chips, so the ladder gets the screen once you scroll (redesign, Checkpoint 6).
 *
 * Two structural choices worth naming:
 *
 * - **The header is an element, not a component, handed to `ListHeaderComponent`.** An inline
 *   component would be a new type on every render and remount the search field, dropping the
 *   keyboard mid-word.
 * - **The header survives an empty result.** Searching for a player who is not there leaves the
 *   search field, the chips and your row exactly where they were, and replaces only the rows. The
 *   prototype renders a blank screen instead (defect 5).
 *
 * What a sync says is fixed under the bar, where it does not scroll away; at large font scales
 * the failure banner joins the list header, because fixed it would take too much of the screen.
 */

import { FlashList } from '@shopify/flash-list';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState, type ReactElement, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import {
  AppBar,
  EmptyState,
  ErrorState,
  FilterChip,
  Icon,
  LoadingState,
  STACK_FONT_SCALE,
  ScreenScaffold,
  SearchInput,
  SelectedBlock,
  ThemedButton,
  ThemedText,
  layout,
  space,
  useTheme,
} from '@/core/design-system';
import type { MatchOutcome, PlayerId, RosterSort } from '@/core/model';

import { RosterRow } from './RosterRow';
import {
  SORT_OPTIONS,
  SYNCING_LABEL,
  SYNC_RETRY_LABEL,
  playerCountLabel,
  type RosterHeaderUi,
  type RosterRowUi,
  type RosterUiState,
} from './rosterUiState';
import { useDebouncedValue } from './useDebouncedValue';
import { rosterStrings } from './strings';
import { useRoster } from './useRoster';
import { useYouAction } from './useYouAction';
import { ViewerRow } from './ViewerRow';

export function RosterScreen() {
  const { state, onEvent } = useRoster();
  const router = useRouter();
  const { fontScale } = useWindowDimensions();
  const stacked = fontScale >= STACK_FONT_SCALE;

  // Local, and immediate. Only the settled value reaches SQL (ARCHITECTURE.md §8).
  const [input, setInput] = useState('');
  const settledQuery = useDebouncedValue(input);

  useEffect(() => {
    onEvent({ type: 'search', query: settledQuery });
  }, [settledQuery, onEvent]);

  const openPlayer = useCallback(
    (id: PlayerId) => router.push({ pathname: '/player/[id]', params: { id } }),
    [router],
  );
  const selectSort = useCallback((sort: RosterSort) => onEvent({ type: 'sort', sort }), [onEvent]);
  // One callback for the whole list, not one per row: `RosterRow` is memoised, and a
  // handler rebuilt per row would re-render every row on every list update.
  const record = useCallback(
    (id: PlayerId, outcome: MatchOutcome) => onEvent({ type: 'record', id, outcome }),
    [onEvent],
  );
  const retry = useCallback(() => onEvent({ type: 'refresh' }), [onEvent]);
  const addPlayer = useCallback(() => router.push('/player/new'), [router]);
  const openViewer = useCallback(() => router.push('/me'), [router]);
  const you = useYouAction();

  const header = state.kind === 'ready' || state.kind === 'empty' ? state.header : null;
  const syncError = state.kind === 'ready' || state.kind === 'empty' ? state.syncError : null;
  const failure = syncError === null ? null : <SyncFailure message={syncError} onRetry={retry} />;

  return (
    <ScreenScaffold applyBottomInset={false}>
      <AppBar
        title={rosterStrings.title}
        season={header?.seasonLabel ?? undefined}
        seasonTestID="roster-season"
        actions={
          header === null
            ? [you]
            : [
                you,
                {
                  icon: 'plus',
                  tone: 'accent',
                  accessibilityLabel: rosterStrings.addPlayerA11y,
                  onPress: addPlayer,
                  testID: 'roster-add-player',
                },
              ]
        }
      />
      {/*
        A sync says it is running, or that it failed, without covering the ladder: the owner's
        decision 2 is that the roster does not block during a sync, and being offline does not
        make the rows already on this device unreadable.
      */}
      {header?.isSyncing === true ? <Syncing /> : null}
      {stacked ? null : failure}
      <RosterBody
        state={state}
        listHeader={
          header === null ? null : (
            <RosterHeader
              header={header}
              failure={stacked ? failure : null}
              stacked={stacked}
              input={input}
              onChangeInput={setInput}
              onSelectSort={selectSort}
              onOpenPlayer={openPlayer}
              onOpenViewer={openViewer}
            />
          )
        }
        onOpenPlayer={openPlayer}
        onRecord={record}
        onRetry={retry}
        onAddPlayer={addPlayer}
      />
    </ScreenScaffold>
  );
}

function Syncing() {
  const { color } = useTheme();
  return (
    <View
      style={[styles.strip, { backgroundColor: color.surface, borderBottomColor: color.divider }]}
    >
      <ThemedText
        variant="bodySmall"
        tone="accent"
        accessibilityLiveRegion="polite"
        testID="roster-sync-status"
      >
        {SYNCING_LABEL}
      </ThemedText>
    </View>
  );
}

/**
 * Why the last sync failed, with its own retry: pull-to-refresh is a gesture with nothing on
 * screen to announce it, and an empty ladder may have nothing to pull against.
 */
function SyncFailure({ message, onRetry }: { message: string; onRetry: () => void }) {
  const { color } = useTheme();
  return (
    <View style={[styles.banner, { borderBottomColor: color.divider }]}>
      <View style={styles.bannerText}>
        <Icon name="alert" tone="negative" />
        <ThemedText
          variant="bodySmall"
          tone="negative"
          accessibilityLiveRegion="polite"
          testID="roster-sync-error"
          style={styles.grow}
        >
          {message}
        </ThemedText>
      </View>
      <ThemedButton
        label={SYNC_RETRY_LABEL}
        variant="quiet"
        accessibilityLabel={rosterStrings.syncRetryA11y}
        onPress={onRetry}
        testID="roster-sync-retry"
      />
    </View>
  );
}

interface RosterHeaderProps {
  header: RosterHeaderUi;
  failure: ReactNode;
  stacked: boolean;
  input: string;
  onChangeInput: (next: string) => void;
  onSelectSort: (sort: RosterSort) => void;
  onOpenPlayer: (id: PlayerId) => void;
  onOpenViewer: () => void;
}

function RosterHeader({
  header,
  failure,
  stacked,
  input,
  onChangeInput,
  onSelectSort,
  onOpenPlayer,
  onOpenViewer,
}: RosterHeaderProps) {
  const { color } = useTheme();
  const { viewer } = header;
  const updated = header.isSyncing ? null : header.lastSyncedLabel;
  const action = (
    <View style={styles.viewerAction}>
      <ThemedButton
        label={viewer === null ? rosterStrings.whoAreYou : rosterStrings.updateMyStats}
        icon={viewer === null ? 'person' : 'refresh'}
        variant="quiet"
        onPress={onOpenViewer}
        accessibilityLabel={
          viewer === null
            ? rosterStrings.whoAreYouA11y
            : rosterStrings.updateMyStatsA11y(viewer.name)
        }
        testID="roster-viewer"
      />
    </View>
  );

  return (
    <View style={[styles.header, { borderBottomColor: color.divider }]}>
      {failure}

      <View style={styles.meta}>
        {/* The bar drops the season at large scales, so it is said here instead. */}
        {stacked && header.seasonLabel !== null ? (
          <ThemedText variant="numericSmall" tone="accent" testID="roster-season">
            {header.seasonLabel}
          </ThemedText>
        ) : null}
        <View style={stacked ? styles.metaStacked : styles.metaLine}>
          {updated === null ? null : (
            <>
              <ThemedText
                variant="bodySmall"
                tone="muted"
                accessibilityLiveRegion="polite"
                testID="roster-sync-status"
              >
                {updated}
              </ThemedText>
              {/* Stacked, each fact has its own line and a separator would hang off the first. */}
              {stacked ? null : (
                <ThemedText variant="bodySmall" tone="muted">
                  {rosterStrings.metaSeparator}
                </ThemedText>
              )}
            </>
          )}
          <ThemedText variant="bodySmall" tone="muted" testID="roster-count">
            {playerCountLabel(header.totalPlayers)}
          </ThemedText>
        </View>
      </View>

      {/*
        The action sits under your row rather than being the row: the row opens your page, and
        "the roster's idea of me is wrong" and "my numbers moved" are answered on the viewer
        screen (ADR-0022).
      */}
      {viewer === null ? (
        action
      ) : (
        <SelectedBlock>
          <ViewerRow viewer={viewer} onPress={onOpenPlayer} />
          {action}
        </SelectedBlock>
      )}

      <View style={styles.controls}>
        <SearchInput value={input} onChangeText={onChangeInput} testID="roster-search" />
        <View style={styles.chips}>
          {SORT_OPTIONS.map((option) => (
            <FilterChip
              key={option.sort}
              label={option.label}
              selected={header.sort === option.sort}
              onPress={() => onSelectSort(option.sort)}
              testID={`roster-sort-${option.sort}`}
            />
          ))}
        </View>
      </View>
    </View>
  );
}

interface RosterBodyProps {
  state: RosterUiState;
  listHeader: ReactElement | null;
  onOpenPlayer: (id: PlayerId) => void;
  onRecord: (id: PlayerId, outcome: MatchOutcome) => void;
  onRetry: () => void;
  onAddPlayer: () => void;
}

function RosterBody({
  state,
  listHeader,
  onOpenPlayer,
  onRecord,
  onRetry,
  onAddPlayer,
}: RosterBodyProps) {
  switch (state.kind) {
    case 'loading':
      return (
        <View testID="roster-loading">
          <LoadingState accessibilityLabel={rosterStrings.loading} />
          {/* The skeleton already says this to a screen reader; the words are for the eye. */}
          <ThemedText
            variant="bodySmall"
            tone="muted"
            align="center"
            style={styles.caption}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          >
            {rosterStrings.loading}
          </ThemedText>
        </View>
      );

    case 'error':
      return (
        <ErrorState
          testID="roster-error"
          title={rosterStrings.errorTitle}
          message={state.message}
          retry={state.canRetry ? { label: rosterStrings.tryAgain, onPress: onRetry } : undefined}
        />
      );

    case 'empty':
    case 'ready':
      // One list for both, with the empty message inside it rather than in place of it.
      // Swapping the `FlashList` out on every fruitless keystroke would tear down the
      // header, and the search field in it.
      return (
        <>
          {/*
            A swipe that recorded nothing says so here, above the ladder rather than in
            place of it. It is not the `error` state: the roster is fine, one write was
            refused, and blanking the list to report that would be defect 5 all over again.
          */}
          {state.kind === 'ready' && state.recordError !== null ? (
            <View style={styles.recordError}>
              <ThemedText
                variant="bodySmall"
                tone="negative"
                accessibilityLiveRegion="polite"
                testID="roster-record-error"
              >
                {state.recordError}
              </ThemedText>
            </View>
          ) : null}

          <FlashList
            data={state.kind === 'ready' ? state.rows : NO_ROWS}
            extraData={state.header.sort}
            // Pull-to-refresh, which is what fires a sync (the owner's decision 1).
            refreshing={state.header.isSyncing}
            onRefresh={onRetry}
            keyExtractor={(row) => row.id}
            renderItem={({ item }) => (
              <RosterRow row={item} onPress={onOpenPlayer} onRecord={onRecord} />
            )}
            ListHeaderComponent={listHeader}
            // Otherwise the list holds on to the row that was visible, and when a cleared
            // search brings the ladder back, that scrolls the header (and the field being
            // typed in) off the screen.
            maintainVisibleContentPosition={KEEP_OFFSET}
            ListEmptyComponent={
              <RosterEmpty
                query={state.kind === 'empty' ? state.query : ''}
                onAddPlayer={onAddPlayer}
              />
            }
            // The chips and your row are inside the list now: one tap has to reach them
            // while the keyboard is up.
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.list}
            testID="roster-list"
          />
        </>
      );
  }
}

/** Nothing matched. The prototype renders a blank screen here (defect 5). */
function RosterEmpty({ query, onAddPlayer }: { query: string; onAddPlayer: () => void }) {
  const needle = query.trim();
  if (needle !== '') {
    // No add action under a fruitless search: it reads as "create the person you were
    // looking for", which is a different — and usually wrong — intention.
    return (
      <EmptyState
        inline
        testID="roster-empty"
        icon="search"
        title={rosterStrings.emptySearchTitle}
        message={rosterStrings.emptySearchBody(needle)}
      />
    );
  }
  return (
    <EmptyState
      inline
      testID="roster-empty"
      icon="users"
      title={rosterStrings.emptyRosterTitle}
      message={rosterStrings.emptyRosterBody}
      action={{
        label: rosterStrings.addPlayer,
        icon: 'plus',
        primary: true,
        accessibilityLabel: rosterStrings.addFirstPlayerA11y,
        onPress: onAddPlayer,
        testID: 'roster-empty-add-player',
      }}
    />
  );
}

/** Stable identity, so an empty list is not a new prop on every render. */
const NO_ROWS: readonly RosterRowUi[] = [];
const KEEP_OFFSET = { disabled: true } as const;

const styles = StyleSheet.create({
  strip: {
    paddingHorizontal: layout.screenGutter,
    paddingVertical: space[6],
    borderBottomWidth: 1,
  },
  banner: {
    flexDirection: 'row',
    // Wraps rather than shrinks, like every other text-beside-control row: at 200 % font
    // scale the sentence and the button cannot share a line.
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: space[8],
    rowGap: space[4],
    paddingHorizontal: layout.screenGutter,
    paddingVertical: space[6],
    borderBottomWidth: 1,
  },
  bannerText: { flexDirection: 'row', flexGrow: 1, flexBasis: '60%', gap: space[8] },
  grow: { flex: 1 },
  header: { borderBottomWidth: 1 },
  meta: { paddingHorizontal: layout.screenGutter, paddingVertical: space[10], gap: space[4] },
  metaLine: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space[6] },
  metaStacked: { gap: space[4] },
  viewerAction: { alignItems: 'flex-start', paddingHorizontal: layout.screenGutter },
  controls: {
    paddingHorizontal: layout.screenGutter,
    paddingTop: space[8],
    paddingBottom: space[6],
    gap: space[6],
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space[8], rowGap: space[4] },
  recordError: { paddingHorizontal: layout.screenGutter, paddingVertical: space[8] },
  caption: { paddingTop: space[14] },
  list: { paddingBottom: space[40] },
});
