/**
 * The Runes section (ADR-0054): every rune of the game with the viewer's level, what it gives now
 * and at the next level, and whether that level can be paid; on request, what its stones cost
 * on the market and which level is worth most (ADR-0055). A level that can be paid is enhanced from
 * its row (ADR-0056); its stones are found and bought there
 * too (ADR-0057, ADR-0060, ADR-0061). The whole reading is one unit, so a balance that did not come back is a failure and
 * never a "cannot".
 */

import { FlashList } from '@shopify/flash-list';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type { RuneBook } from '@/core/collection';
import { statFormatter, type AvatarRunes } from '@/core/common';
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
  SearchInput,
  ThemedButton,
  ThemedText,
  layout,
  space,
  useTheme,
} from '@/core/design-system';
import type { ViewerAvatar } from '@/core/model';

import { EnhanceSheet } from './EnhanceSheet';
import { StonesSheet } from './StonesSheet';
import {
  NO_FILTERS,
  PLACES,
  SORTS,
  STATUSES,
  filterRunes,
  filtersSummary,
  sortRunes,
  climbGain,
  holdUnsettled,
  toRunesUi,
  type RuneFilters,
  type RuneRowUi,
  type RuneSort,
  type RunesUi,
} from './runesUiState';
import { stoneShop, type StoneShop } from './stoneChoice';
import { runesStrings as words } from './strings';
import { useRunes, type RunesFailure } from './useRunes';
import { useStonePrices, type StonePrices } from './useStonePrices';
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

interface Enhancing {
  readonly row: RuneRowUi;
  readonly book: RuneBook;
  readonly held: AvatarRunes;
}

function RunesBody({ avatar }: { avatar: ViewerAvatar }) {
  const { data, failure, running, refresh, settling, unsettled } = useRunes(avatar);
  const [filters, setFilters] = useState(NO_FILTERS);
  const [open, setOpen] = useState(false);
  const [sort, setSort] = useState<RuneSort>('GRADE');
  // The row as it was when the sheet opened: a refresh under it must not change what it asks.
  const [enhancing, setEnhancing] = useState<Enhancing | null>(null);
  const [buying, setBuying] = useState<StoneShop | null>(null);
  // A finished rune needs no stones.
  const tickers = useMemo(
    () =>
      data === null
        ? []
        : data.book.runes
            .filter((rune) => (data.held.levels.get(rune.id) ?? 0) < rune.levels.length)
            .map((rune) => rune.ticker),
    [data],
  );
  const prices = useStonePrices(avatar.planet, tickers);
  const { outcomes } = prices;
  const whole = prices.phase !== 'idle';
  const ui = useMemo(() => {
    if (data === null) return null;
    const read = toRunesUi(
      data.book,
      data.held,
      whole || outcomes.size > 0 ? outcomes : null,
      whole,
    );
    return { ...read, rows: holdUnsettled(read.rows, unsettled) };
  }, [data, outcomes, whole, unsettled]);
  // What the screen is like when a search ends, not when it was asked for.
  const now = useRef<{ data: typeof data; free: boolean; unsettled: typeof unsettled } | null>(
    null,
  );
  useEffect(() => {
    now.current = { data, free: buying === null && enhancing === null, unsettled };
  });
  const rows = useMemo(
    () => (ui === null ? [] : sortRunes(filterRunes(ui.rows, filters), sort)),
    [ui, filters, sort],
  );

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

  const enhance = (row: RuneRowUi): void => setEnhancing({ row, book: data.book, held: data.held });
  const find = async (row: RuneRowUi): Promise<void> => {
    const rune = data.book.runes.find((each) => each.id === row.id);
    const found = rune === undefined ? null : await prices.find(rune.ticker);
    const { current } = now;
    // Another sheet was opened meanwhile, or something was paid: the row now has its own button.
    if (found === null || !current?.free || current.data === null) return;
    if (current.unsettled.has(row.id)) return;
    const shop = stoneShop(current.data.book, current.data.held, found, row.id);
    if (shop !== null && shop.lots.length > 0) setBuying(shop);
  };
  const seeking = data.book.runes.find((rune) => rune.ticker === prices.finding)?.id;
  // The stones just bought, once the avatar's own reading has them.
  const supplied = buying === null ? undefined : ui.rows.find((row) => row.id === buying.rune.id);

  return (
    <>
      <FlashList
        data={rows}
        refreshing={running}
        onRefresh={refresh}
        keyExtractor={(row) => String(row.id)}
        renderItem={({ item }) => (
          <RuneRow
            row={item}
            onEnhance={() => enhance(item)}
            onBuy={() => setBuying(stoneShop(data.book, data.held, outcomes, item.id))}
            // While all are being read, its turn comes.
            onFind={prices.phase === 'running' ? null : () => void find(item)}
            finding={seeking === item.id}
            waiting={seeking !== undefined}
          />
        )}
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
            <Prices
              prices={prices}
              onStart={() => {
                // The question the reading answers; the other orders are one tap away.
                if (prices.phase === 'idle') setSort('CP');
                prices.start();
              }}
              sort={sort}
              onSort={setSort}
              toBuy={filters.toBuy}
              onToBuy={() => setFilters((now) => ({ ...now, toBuy: !now.toBuy }))}
            />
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
        // A row's button works at the first tap with the keyboard open.
        keyboardShouldPersistTaps="handled"
        testID="runes-list"
      />
      {buying === null ? null : (
        <StonesSheet
          avatar={avatar}
          shop={buying}
          onClose={() => setBuying(null)}
          onGone={prices.forget}
          settling={settling}
          onEnhance={
            supplied === undefined || supplied.steps.length === 0
              ? null
              : () => {
                  setBuying(null);
                  enhance(supplied);
                }
          }
        />
      )}
      {enhancing === null ? null : (
        <EnhanceSheet
          avatar={avatar}
          name={enhancing.row.name}
          steps={enhancing.row.steps}
          held={enhancing.held}
          gainOf={(levels) => climbGain(enhancing.book, enhancing.held, enhancing.row.id, levels)}
          onClose={() => setEnhancing(null)}
          settling={settling}
        />
      )}
    </>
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

function Prices({
  prices,
  onStart,
  sort,
  onSort,
  toBuy,
  onToBuy,
}: {
  prices: StonePrices;
  onStart: () => void;
  sort: RuneSort;
  onSort: (sort: RuneSort) => void;
  toBuy: boolean;
  onToBuy: () => void;
}) {
  const { color } = useTheme();
  const { phase, total, failed } = prices;
  const done = prices.outcomes.size;
  return (
    <View style={[styles.prices, { borderColor: color.divider }]}>
      <View style={styles.action}>
        {phase === 'running' ? (
          <ThemedButton
            label={words.stop}
            accessibilityLabel={words.stopA11y}
            variant="secondary"
            onPress={prices.stop}
            testID="runes-prices-stop"
          />
        ) : (
          <ThemedButton
            label={phase === 'idle' ? words.readPrices : words.readAgain}
            accessibilityLabel={words.readPricesA11y}
            variant={phase === 'idle' ? 'primary' : 'secondary'}
            onPress={onStart}
            testID="runes-prices-read"
          />
        )}
      </View>
      {phase === 'running' && total > 0 ? (
        <Meter fraction={done / total} accessibilityLabel={words.progressA11y} />
      ) : null}
      {phase === 'running' || phase === 'stopped' ? (
        <Notice
          text={phase === 'running' ? words.reading(done, total) : words.readStopped(done, total)}
          live
          testID="runes-prices-status"
        />
      ) : null}
      {failed > 0 && (phase === 'done' || phase === 'stopped') ? (
        <Notice
          text={words.pricesFailed(failed)}
          tone="warning"
          testID="runes-prices-failed"
          action={{
            label: words.retryPrices,
            onPress: prices.retryFailed,
            testID: 'runes-prices-retry',
          }}
        />
      ) : null}
      {phase === 'idle' ? null : (
        <>
          <ThemedText variant="bodySmall" tone="muted">
            {words.pricesNote}
          </ThemedText>
          <View style={styles.chips}>
            <FilterChip
              label={words.toBuyOnly}
              accessibilityLabel={words.toBuyOnlyA11y}
              selected={toBuy}
              onPress={onToBuy}
              testID="runes-to-buy"
            />
          </View>
          <View style={styles.chips}>
            {SORTS.map((each) => (
              <FilterChip
                key={each}
                label={words.sort[each]}
                accessibilityLabel={words.sortA11y(words.sort[each])}
                selected={sort === each}
                onPress={() => onSort(each)}
                testID={`runes-sort-${each}`}
              />
            ))}
          </View>
        </>
      )}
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
  // Blanks alone filter nothing, but there is something to clear.
  const changed = summary !== words.filtersNone || filters.name !== '';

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
      <SearchInput
        value={filters.name}
        onChangeText={(name) => onChange({ ...filters, name })}
        placeholder={words.searchName}
        testID="runes-search"
      />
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

function RuneRow({
  row,
  onEnhance,
  onBuy,
  onFind,
  finding,
  waiting,
}: {
  row: RuneRowUi;
  onEnhance: () => void;
  onBuy: () => void;
  onFind: (() => void) | null;
  /** Its own stones are being looked for. */
  finding: boolean;
  /** Some stones are: one search at a time. */
  waiting: boolean;
}) {
  const { color } = useTheme();
  const { steps } = row;
  const top = steps.at(-1);
  const canFind = row.canFind && onFind !== null;
  return (
    <View style={[styles.row, { borderBottomColor: color.divider }]}>
      {/* One swipe stop for what the rune says; its button is another. */}
      <View
        accessible
        accessibilityLabel={row.a11y}
        style={styles.says}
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
        {row.priceText === null ? null : (
          <ThemedText variant="bodySmall" tone="body">
            {row.priceText}
          </ThemedText>
        )}
        {row.worthText === null ? null : (
          <ThemedText variant="label" tone="strong">
            {row.worthText}
          </ThemedText>
        )}
        <View style={styles.verdict}>
          {row.ready && !row.settling ? <Icon name="check" tone="accent" size={FOLD} /> : null}
          <ThemedText
            variant="label"
            tone={row.ready && !row.settling ? 'accent' : 'muted'}
            style={styles.value}
          >
            {row.verdict}
          </ThemedText>
        </View>
      </View>
      {top === undefined && !row.canBuy && !canFind ? null : (
        <View style={styles.action}>
          {top === undefined ? null : (
            <ThemedButton
              label={words.enhance}
              accessibilityLabel={words.enhanceA11y(row.name, top.from + top.levels)}
              variant="secondary"
              onPress={onEnhance}
              testID={`runes-enhance-${row.id}`}
            />
          )}
          {!row.canBuy ? null : (
            <ThemedButton
              label={words.buyStones}
              accessibilityLabel={words.buyStonesA11y(row.name)}
              variant="secondary"
              onPress={onBuy}
              testID={`runes-buy-${row.id}`}
            />
          )}
          {!canFind ? null : (
            <ThemedButton
              label={words.findStones}
              accessibilityLabel={words.findStonesA11y(row.name)}
              variant="secondary"
              busy={finding}
              disabled={waiting && !finding}
              onPress={onFind}
              testID={`runes-find-${row.id}`}
            />
          )}
        </View>
      )}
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
  /** No line below: the filters that follow draw their own. */
  prices: {
    paddingHorizontal: layout.screenGutter,
    paddingVertical: space[8],
    borderTopWidth: 1,
    gap: space[8],
  },
  // Side by side; at a large text size the second goes under the first.
  action: { flexDirection: 'row', flexWrap: 'wrap', gap: space[8] },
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
    gap: space[8],
    borderBottomWidth: 1,
  },
  says: { gap: space[4] },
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
