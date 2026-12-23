/**
 * The Runes section (ADR-0054): every rune of the game with the viewer's level, what it gives now
 * and at the next level, and whether that level can be paid. Read only: nothing here buys or
 * enhances. The whole reading is one unit, so a balance that did not come back is a failure and
 * never a "cannot".
 */

import { FlashList } from '@shopify/flash-list';
import { useRouter } from 'expo-router';
import { useMemo, useState, type ReactElement } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { statFormatter } from '@/core/common';
import { useViewerAvatar } from '@/core/data';
import {
  AppBar,
  EmptyState,
  ErrorState,
  FilterChip,
  Icon,
  LoadingState,
  Meter,
  Notice,
  PushedScreen,
  ThemedButton,
  ThemedText,
  layout,
  space,
  useTheme,
} from '@/core/design-system';
import type { ViewerAvatar } from '@/core/model';

import {
  NO_FILTERS,
  PLACES,
  STATUSES,
  filterRunes,
  filtersSummary,
  toRunesUi,
  type RuneFilters,
  type RuneRowUi,
  type RunesUi,
} from './runesUiState';
import { runesStrings as words } from './strings';
import { useRunes, type RunesFailure } from './useRunes';
import { useYouAction } from './useYouAction';

const FAILURE: Record<RunesFailure, string> = {
  OFFLINE: words.offline,
  FAILED: words.failed,
  MALFORMED: words.malformed,
  NO_STATE: words.noState,
  NO_AVATAR: words.noSuchAvatar,
};

export function RunesScreen() {
  const you = useYouAction();
  const router = useRouter();
  const avatar = useViewerAvatar();
  return (
    <PushedScreen>
      <AppBar title={words.title} actions={[you]} />
      {avatar === null ? (
        <EmptyState
          testID="runes-no-avatar"
          icon="users"
          title={words.noAvatarTitle}
          message={words.noAvatarBody}
          action={{
            label: words.noAvatarAction,
            primary: true,
            onPress: () => router.push('/you/avatar'),
            testID: 'runes-open-viewer',
          }}
        />
      ) : (
        <RunesBody key={`${avatar.planet}:${avatar.address}`} avatar={avatar} />
      )}
    </PushedScreen>
  );
}

function RunesBody({ avatar }: { avatar: ViewerAvatar }) {
  const { data, failure, running, refresh } = useRunes(avatar);
  const [filters, setFilters] = useState(NO_FILTERS);
  const [open, setOpen] = useState(false);
  const ui = useMemo(() => (data === null ? null : toRunesUi(data.book, data.held)), [data]);
  const rows = useMemo(() => (ui === null ? [] : filterRunes(ui.rows, filters)), [ui, filters]);

  if (data === null || ui === null) {
    return failure === null ? (
      <LoadingState accessibilityLabel={words.loading} testID="runes-loading" />
    ) : (
      <ErrorState
        testID="runes-error"
        title={words.failedTitle}
        message={FAILURE[failure]}
        retry={{ label: words.retry, onPress: refresh, testID: 'runes-retry' }}
      />
    );
  }

  return (
    <FlashList
      data={rows}
      refreshing={running}
      onRefresh={refresh}
      keyExtractor={(row) => String(row.id)}
      renderItem={({ item }) => <RuneRow row={item} />}
      ListHeaderComponent={
        <View>
          <Summary ui={ui} crystal={data.held.crystal} ncg={data.held.ncg}>
            {failure === null ? null : (
              <Notice
                text={`${FAILURE[failure]} ${words.stale}`}
                tone="negative"
                live
                testID="runes-refresh-error"
                action={{ label: words.retry, onPress: refresh, testID: 'runes-refresh-retry' }}
              />
            )}
          </Summary>
          <Filters
            rows={ui.rows}
            filters={filters}
            onChange={setFilters}
            open={open}
            onToggle={() => setOpen((current) => !current)}
          />
        </View>
      }
      ListEmptyComponent={
        <EmptyState
          inline
          testID="runes-empty"
          title={words.emptyTitle}
          message={words.emptyBody}
        />
      }
      // A filter that empties the list must not scroll its own panel away.
      maintainVisibleContentPosition={KEEP_OFFSET}
      contentContainerStyle={styles.list}
      testID="runes-list"
    />
  );
}

function Summary({
  ui,
  crystal,
  ncg,
  children,
}: {
  ui: RunesUi;
  crystal: number;
  ncg: number;
  children: ReactElement | null;
}) {
  const progress = words.owned(ui.owned, ui.rows.length);
  return (
    <View style={styles.section}>
      <ThemedText variant="titleMedium" tone="primary" testID="runes-owned">
        {progress}
      </ThemedText>
      {ui.rows.length === 0 ? null : (
        <Meter fraction={ui.owned / ui.rows.length} accessibilityLabel={progress} />
      )}
      <ThemedText variant="titleSmall" tone="primary" testID="runes-bonus">
        {ui.bonusText}
      </ThemedText>
      <ThemedText variant="bodySmall" tone="muted" testID="runes-bracket">
        {`${ui.bracketText} ${words.bonusNote}`}
      </ThemedText>
      <ThemedText variant="bodySmall" tone="body" testID="runes-balance">
        {words.balance(statFormatter.exact(crystal), statFormatter.exact(Math.floor(ncg)))}
      </ThemedText>
      <ThemedText variant="bodySmall" tone="body" testID="runes-ready">
        {words.ready(ui.ready)}
      </ThemedText>
      {ui.unknown === 0 ? null : (
        <Notice text={words.unknown(ui.unknown)} tone="warning" testID="runes-unknown" />
      )}
      {children}
    </View>
  );
}

function Filters({
  rows,
  filters,
  onChange,
  open,
  onToggle,
}: {
  rows: readonly RuneRowUi[];
  filters: RuneFilters;
  onChange: (filters: RuneFilters) => void;
  open: boolean;
  onToggle: () => void;
}) {
  const { color } = useTheme();
  const summary = filtersSummary(filters);
  const grades = [...new Set(rows.map((row) => row.grade))].sort((a, b) => b - a);
  const stats = [...new Set(rows.flatMap((row) => [...row.stats]))].sort();
  const changed = summary !== words.filtersNone;

  /** One row of chips: "all", then each value. */
  const choice = <T extends string | number>(
    name: 'grade' | 'stat' | 'place',
    all: string,
    values: readonly T[],
    label: (value: T) => string,
  ) => (
    <View style={styles.chips}>
      <FilterChip
        label={all}
        selected={filters[name] === null}
        onPress={() => onChange({ ...filters, [name]: null })}
        testID={`runes-${name}-all`}
      />
      {values.map((value) => (
        <FilterChip
          key={value}
          label={label(value)}
          selected={filters[name] === value}
          onPress={() => onChange({ ...filters, [name]: value })}
          testID={`runes-${name}-${value}`}
        />
      ))}
    </View>
  );

  return (
    <View style={[styles.filters, { borderColor: color.divider }]}>
      <View style={styles.bar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${words.filters}, ${summary}. ${words.filtersToggleA11y(open)}`}
          accessibilityState={{ expanded: open }}
          onPress={onToggle}
          style={styles.toggle}
          testID="runes-filters-toggle"
        >
          <ThemedText variant="label" tone="primary">
            {words.filtersBar}
          </ThemedText>
          <ThemedText
            variant="bodySmall"
            tone="muted"
            style={styles.grow}
            testID="runes-filters-summary"
          >
            {summary}
          </ThemedText>
          <View style={open ? styles.open : undefined}>
            <Icon name="chevron" tone="muted" size={FOLD} />
          </View>
        </Pressable>
        {changed ? (
          <ThemedButton
            label={words.reset}
            accessibilityLabel={words.resetA11y}
            variant="quiet"
            onPress={() => onChange(NO_FILTERS)}
            testID="runes-filters-reset"
          />
        ) : null}
      </View>
      {open ? (
        <>
          <View style={styles.chips}>
            {STATUSES.map((status) => (
              <FilterChip
                key={status}
                label={words.status[status]}
                selected={filters.status === status}
                onPress={() => onChange({ ...filters, status })}
                testID={`runes-status-${status}`}
              />
            ))}
          </View>
          {choice('grade', words.allGrades, grades, words.grade)}
          {choice('stat', words.allStats, stats, (stat) => stat)}
          {choice('place', words.allPlaces, PLACES, words.place)}
        </>
      ) : null}
    </View>
  );
}

function RuneRow({ row }: { row: RuneRowUi }) {
  const { color } = useTheme();
  return (
    // One swipe stop per rune.
    <View
      accessible
      accessibilityLabel={row.a11y}
      style={[styles.row, { borderBottomColor: color.divider }]}
      testID={`runes-row-${row.id}`}
    >
      <View style={styles.heading}>
        <ThemedText variant="titleMedium" tone="primary" style={styles.name}>
          {row.name}
        </ThemedText>
        <ThemedText variant="label" tone={row.owned ? 'strong' : 'muted'}>
          {row.levelText}
        </ThemedText>
      </View>
      <ThemedText variant="bodySmall" tone="muted">
        {row.facts}
      </ThemedText>
      <View style={styles.figures}>
        {row.figures.map((figure) => (
          <View key={figure.label} style={styles.figure}>
            <ThemedText variant="label" tone="muted">
              {figure.label}
            </ThemedText>
            <ThemedText variant="numericSmall" tone="primary" style={styles.value}>
              {figure.value}
              {figure.next === null ? null : (
                <ThemedText variant="numericSmall" tone="accent">
                  {`${words.arrow}${figure.next}`}
                </ThemedText>
              )}
            </ThemedText>
          </View>
        ))}
      </View>
      {row.costText === null ? null : (
        <ThemedText variant="bodySmall" tone="body">
          {row.costText}
        </ThemedText>
      )}
      {row.gainText === null ? null : (
        <ThemedText variant="bodySmall" tone="muted">
          {row.gainText}
        </ThemedText>
      )}
      <View style={styles.verdict}>
        {row.ready ? <Icon name="check" tone="accent" size={FOLD} /> : null}
        <ThemedText variant="label" tone={row.ready ? 'accent' : 'muted'} style={styles.value}>
          {row.verdict}
        </ThemedText>
      </View>
    </View>
  );
}

const KEEP_OFFSET = { disabled: true } as const;
const FOLD = 18;

const styles = StyleSheet.create({
  list: { paddingBottom: space[40] },
  section: { paddingHorizontal: layout.screenGutter, paddingVertical: space[10], gap: space[8] },
  filters: {
    paddingHorizontal: layout.screenGutter,
    paddingVertical: space[8],
    borderTopWidth: 1,
    borderBottomWidth: 1,
    gap: space[8],
  },
  bar: { flexDirection: 'row', alignItems: 'center', gap: space[8] },
  toggle: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[8],
    minHeight: layout.minTouchTarget,
  },
  grow: { flex: 1 },
  open: { transform: [{ rotate: '90deg' }] },
  chips: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space[8], rowGap: space[4] },
  row: {
    paddingHorizontal: layout.screenGutter,
    paddingVertical: space[12],
    gap: space[4],
    borderBottomWidth: 1,
  },
  // Wraps, so at a large text size the level goes under the name instead of squeezing it.
  heading: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    columnGap: space[12],
  },
  name: { flexShrink: 1 },
  figures: { gap: space[2] },
  figure: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: space[8] },
  value: { flexShrink: 1 },
  verdict: { flexDirection: 'row', alignItems: 'center', gap: space[4] },
});
