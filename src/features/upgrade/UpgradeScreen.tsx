/**
 * The Upgrade section (the upgrade plan, phase 3): equipment to buy as material for raising another
 * piece, ranked by NCG per Gexp against a ceiling for its grade, and bought through the cart.
 *
 * **Nothing is read until "Find material" is pressed** (`useUpgradeMarket`), and grade 7 — the
 * biggest read and the one with the least to gain — starts switched on (owner, 2026-11-18). Offers
 * over the ceiling are counted, not listed. "Only raised" starts off; when on, it says how many +0
 * pieces it hides. The ceilings and the bargain thresholds can each be overridden per grade.
 *
 * Before a read the screen holds only what scopes it (grade 7, the ceilings and bargains). The view
 * filters and the planner appear once a read has started, since they act on nothing until then
 * (redesign, decision 1).
 */

import { FlashList, type FlashListRef } from '@shopify/flash-list';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import {
  GRADE_RANGES,
  ceilingAt,
  materialCandidates,
  observedFloors,
  rankMaterials,
  type BaseExpByItem,
  type EnhancementCosts,
  type EnhancementExp,
  type EquipmentCatalog,
} from '@/core/collection';
import { useViewerAvatar } from '@/core/data';
import {
  AppBar,
  FilterChip,
  Icon,
  Meter,
  Notice,
  PushedScreen,
  SelectableRow,
  SelectionBar,
  ThemedButton,
  ThemedField,
  ThemedText,
  layout,
  space,
  useTheme,
  useToast,
} from '@/core/design-system';
import type { Planet } from '@/core/model';
import { formatNcg, type BatchPlan } from '@/core/purchase';
import { BatchSheet } from '@/core/purchase/BatchSheet';

import { PlannerSheet } from './PlannerSheet';
import { upgradeStrings as words } from './strings';
import {
  SLOTS,
  filterListings,
  parseCeiling,
  readingStatus,
  selectionTitle,
  toMaterialRow,
  upgradePlan,
} from './upgradeUiState';
import { useUpgradeMarket } from './useUpgradeMarket';
import { useUpgradeSheets } from './useUpgradeSheets';
import { useYouAction } from './useYouAction';

export function UpgradeScreen() {
  const avatar = useViewerAvatar();
  const planet = avatar?.planet ?? 'heimdall';
  const loaded = useUpgradeSheets(planet);
  const you = useYouAction();

  if (loaded.status === 'ready') {
    return (
      <UpgradeBody
        planet={planet}
        base={loaded.base}
        levels={loaded.levels}
        catalog={loaded.catalog}
        costs={loaded.costs}
        onChain={loaded.onChain}
      />
    );
  }

  return (
    <PushedScreen>
      <AppBar title={words.title} actions={[you]} />
      <View style={styles.centred} testID="upgrade-sheets-state">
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
                  : loaded.reason === 'NO_EXP'
                    ? words.sheetNoExp
                    : words.sheetFailedOther}
            </ThemedText>
            <ThemedButton
              label={words.sheetRetry}
              onPress={loaded.retry}
              testID="upgrade-sheets-retry"
            />
          </>
        )}
      </View>
    </PushedScreen>
  );
}

interface UpgradeBodyProps {
  planet: Planet;
  base: BaseExpByItem;
  levels: EnhancementExp;
  catalog: EquipmentCatalog;
  costs: EnhancementCosts;
  onChain: boolean;
}

const CEILING_GRADES = [9, 8, 7] as const;
/** Scrolled further than this (px), the list shows the back-to-top button. */
const SHOW_TOP_BUTTON_AFTER = 600;

function UpgradeBody({ planet, base, levels, catalog, costs, onChain }: UpgradeBodyProps) {
  const { color } = useTheme();
  const router = useRouter();
  const you = useYouAction();
  const [withValkyrie, setWithValkyrie] = useState(true);
  const candidates = useMemo(
    () => materialCandidates(base, { minGrade: withValkyrie ? 7 : 8 }),
    [base, withValkyrie],
  );
  const market = useUpgradeMarket(planet, candidates);

  const [grade, setGrade] = useState<number | null>(null);
  const [slot, setSlot] = useState<string | null>(null);
  const [onlyRaised, setOnlyRaised] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const filtersSummary =
    grade === null && slot === null && !onlyRaised
      ? words.filtersNone
      : [
          grade === null ? null : words.gradeChip(grade),
          slot === null ? null : words.slotChip(slot),
          onlyRaised ? words.onlyRaised : null,
        ]
          .filter((part) => part !== null)
          .join(' · ');
  const [showThresholds, setShowThresholds] = useState(false);
  const [ceilingText, setCeilingText] = useState<Readonly<Record<number, string>>>({});
  const [bargainText, setBargainText] = useState<Readonly<Record<number, string>>>({});

  const grades = useMemo(
    () => [...new Set(candidates.map((candidate) => candidate.grade))].sort((a, b) => b - a),
    [candidates],
  );

  // The ceilings move with the date, so the ranking takes the date when it is worked out.
  const ceilings = useMemo(() => {
    const own: Record<number, number> = {};
    for (const g of CEILING_GRADES) {
      const typed = parseCeiling(ceilingText[g] ?? '');
      if (typed !== null) own[g] = typed;
    }
    return own;
  }, [ceilingText]);
  const optimums = useMemo(() => {
    const own: Record<number, number> = {};
    for (const g of CEILING_GRADES) {
      const typed = parseCeiling(bargainText[g] ?? '');
      if (typed !== null) own[g] = typed;
    }
    return own;
  }, [bargainText]);
  const floors = useMemo(
    () => observedFloors(market.listings, base, levels),
    [market.listings, base, levels],
  );

  const ranking = useMemo(
    () =>
      rankMaterials(filterListings(market.listings, base, { grade, slot }), base, levels, {
        now: new Date(),
        ceilings,
        optimums,
        floors,
        onlyRaised,
        ...(market.ownAgent === null ? {} : { ownAgentAddress: market.ownAgent }),
      }),
    [
      market.listings,
      base,
      levels,
      grade,
      slot,
      ceilings,
      optimums,
      floors,
      onlyRaised,
      market.ownAgent,
    ],
  );
  const rows = useMemo(
    () => ranking.offers.map((scored) => ({ scored, ui: toMaterialRow(scored, catalog) })),
    [ranking.offers, catalog],
  );

  // What the planner buys from: everything in range, whatever the list's grade, slot and level filters.
  const plannerOffers = useMemo(
    () =>
      rankMaterials(market.listings, base, levels, {
        now: new Date(),
        ceilings,
        optimums,
        floors,
        ...(market.ownAgent === null ? {} : { ownAgentAddress: market.ownAgent }),
      }).offers,
    [market.listings, base, levels, ceilings, optimums, floors, market.ownAgent],
  );
  const [planning, setPlanning] = useState(false);

  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const toggle = (key: string): void => {
    setSelected((current) => {
      const next = new Set(current);
      if (!next.delete(key)) next.add(key);
      return next;
    });
  };
  const chosen = ranking.offers.filter((scored) => selected.has(scored.listing.productId));
  // A bargain is an offer under its grade's optimum (`band === 'optimum'`, see upgradeRanking.ts).
  const bargains = useMemo(
    () => ranking.offers.filter((scored) => scored.band === 'optimum'),
    [ranking.offers],
  );
  const addBargains = (): void => {
    setSelected((current) => {
      const next = new Set(current);
      for (const scored of bargains) next.add(scored.listing.productId);
      return next;
    });
  };

  const listRef = useRef<FlashListRef<(typeof rows)[number]>>(null);
  const [farDown, setFarDown] = useState(false);
  // The batch as it was when BUY was pressed: its lines must not vanish as the pieces are bought.
  const [buying, setBuying] = useState<BatchPlan | null>(null);
  const bought = (productId: string): void => {
    market.markSold(productId);
    setSelected((current) => {
      if (!current.has(productId)) return current;
      const next = new Set(current);
      next.delete(productId);
      return next;
    });
  };

  // A finished read is told once, as a toast; while it runs, or when it stopped, the line stays.
  const toast = useToast('upgrade-toast');
  const phase = market.phase;
  const { show } = toast;
  useEffect(() => {
    if (phase === 'done') show(readingStatus(phase, market.done, market.total) ?? '');
  }, [phase, market.done, market.total, show]);
  const status = phase === 'done' ? null : readingStatus(phase, market.done, market.total);
  // A read exists from the moment it starts: rows arrive while it runs, and so do their filters.
  const read = market.phase !== 'idle';
  const ownThresholds = Object.keys(ceilings).length + Object.keys(optimums).length > 0;

  const listHeader = (
    <View>
      <View style={styles.section}>
        <ThemedText variant="bodyMessage" tone="body" testID="upgrade-intro">
          {words.intro}
        </ThemedText>
        {onChain ? null : (
          <Notice text={words.notOnChain} tone="negative" testID="upgrade-not-on-chain" />
        )}

        <View style={styles.actions}>
          {market.phase === 'running' ? (
            <ThemedButton
              label={words.stop}
              accessibilityLabel={words.stopA11y}
              variant="secondary"
              onPress={market.stop}
              testID="upgrade-stop"
            />
          ) : (
            // Filled only before the first read: after it, the filled action is Buy.
            <ThemedButton
              label={read ? words.again : words.find}
              accessibilityLabel={read ? words.againA11y : words.findA11y}
              variant={read ? 'secondary' : 'primary'}
              disabled={candidates.length === 0}
              onPress={market.start}
              testID="upgrade-find"
            />
          )}
          <FilterChip
            label={withValkyrie ? words.withValkyrie : words.withoutValkyrie}
            accessibilityLabel={words.valkyrieA11y}
            selected={withValkyrie}
            onPress={() => {
              // With grade 7 out of the read, a filter on it would leave the list empty and no
              // chip to say why: it goes back to every grade.
              if (withValkyrie && grade === 7) setGrade(null);
              setWithValkyrie(!withValkyrie);
            }}
            testID="upgrade-valkyrie"
          />
        </View>
        <ThemedText variant="bodySmall" tone="muted">
          {words.grade7Note}
        </ThemedText>
        {market.phase === 'running' && market.total > 0 ? (
          <Meter fraction={market.done / market.total} accessibilityLabel={words.progressA11y} />
        ) : null}
        {status === null ? null : (
          <Notice text={status} tone="accent" live testID="upgrade-status" />
        )}
        {market.failed > 0 && market.phase !== 'running' ? (
          <Notice
            text={words.failed(market.failed)}
            tone="negative"
            testID="upgrade-failed"
            action={{
              label: words.retryFailed,
              accessibilityLabel: words.retryFailedA11y,
              onPress: market.retryFailed,
              testID: 'upgrade-retry-failed',
            }}
          />
        ) : null}
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={words.thresholdsA11y(
          ownThresholds ? words.thresholds : words.thresholdsDefault,
          showThresholds,
        )}
        accessibilityState={{ expanded: showThresholds }}
        onPress={() => setShowThresholds((current) => !current)}
        style={[styles.fold, { borderColor: color.divider }]}
        testID="upgrade-thresholds-toggle"
      >
        <ThemedText variant="label" tone="primary" style={styles.foldTitle}>
          {ownThresholds ? words.thresholds : words.thresholdsDefault}
        </ThemedText>
        <ThemedText variant="label" tone="accent">
          {words.thresholdsEdit}
        </ThemedText>
        <View style={showThresholds ? styles.open : undefined}>
          <Icon name="chevron" tone="muted" size={FOLD} />
        </View>
      </Pressable>
      {showThresholds ? (
        <View style={styles.fields}>
          {CEILING_GRADES.filter((g) => grades.includes(g)).map((g) => {
            const ceiling = formatNcg(ceilingAt(GRADE_RANGES[g]!, new Date()));
            const optimum = formatNcg(GRADE_RANGES[g]!.optimum);
            return (
              <View key={g} style={styles.grade}>
                <ThemedField
                  label={words.ceilingLabel(g)}
                  value={ceilingText[g] ?? ''}
                  onChangeText={(text) => setCeilingText((current) => ({ ...current, [g]: text }))}
                  hint={words.ceilingHint(ceiling)}
                  numeric
                  testID={`upgrade-ceiling-${g}`}
                />
                <ThemedField
                  label={words.bargainLabel(g)}
                  value={bargainText[g] ?? ''}
                  onChangeText={(text) => setBargainText((current) => ({ ...current, [g]: text }))}
                  hint={words.bargainHint(optimum)}
                  numeric
                  testID={`upgrade-bargain-${g}`}
                />
              </View>
            );
          })}
        </View>
      ) : null}

      {read ? (
        <View style={styles.section}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${words.filters}, ${filtersSummary}. ${words.filtersToggleA11y(showFilters)}`}
            accessibilityState={{ expanded: showFilters }}
            onPress={() => setShowFilters((current) => !current)}
            style={styles.filtersBar}
            testID="upgrade-filters-toggle"
          >
            <ThemedText variant="label" tone="primary">
              {words.filters}
            </ThemedText>
            <ThemedText variant="bodySmall" tone="muted" style={styles.foldTitle}>
              {filtersSummary}
            </ThemedText>
            <View style={showFilters ? styles.open : undefined}>
              <Icon name="chevron" tone="muted" size={FOLD} />
            </View>
          </Pressable>
          {showFilters ? (
            <>
              <View style={styles.chips}>
                <FilterChip
                  label={words.gradeAll}
                  accessibilityLabel={words.gradeAllA11y}
                  selected={grade === null}
                  onPress={() => setGrade(null)}
                  testID="upgrade-grade-all"
                />
                {grades.map((value) => (
                  <FilterChip
                    key={value}
                    label={words.gradeChip(value)}
                    accessibilityLabel={words.gradeChipA11y(value)}
                    selected={grade === value}
                    onPress={() => setGrade(value)}
                    testID={`upgrade-grade-${value}`}
                  />
                ))}
              </View>
              <View style={styles.chips}>
                <FilterChip
                  label={words.slotAll}
                  accessibilityLabel={words.slotAllA11y}
                  selected={slot === null}
                  onPress={() => setSlot(null)}
                  testID="upgrade-slot-all"
                />
                {SLOTS.map((value) => (
                  <FilterChip
                    key={value}
                    label={words.slotChip(value)}
                    accessibilityLabel={words.slotChipA11y(value)}
                    selected={slot === value}
                    onPress={() => setSlot(value)}
                    testID={`upgrade-slot-${value}`}
                  />
                ))}
              </View>
              <View style={styles.chips}>
                <FilterChip
                  label={words.onlyRaised}
                  accessibilityLabel={words.levelsA11y}
                  selected={onlyRaised}
                  onPress={() => setOnlyRaised((current) => !current)}
                  testID="upgrade-only-raised"
                />
              </View>
            </>
          ) : null}

          {ranking.over === 0 ? null : (
            <Notice text={words.overCeiling(ranking.over)} testID="upgrade-over" />
          )}
          {ranking.leftOutAtZero === 0 ? null : (
            <Notice
              text={words.leftOutAtZero(ranking.leftOutAtZero)}
              tone="accent"
              testID="upgrade-left-out"
            />
          )}
          <View style={styles.actions}>
            <ThemedButton
              label={words.plan}
              accessibilityLabel={words.planA11y}
              variant="secondary"
              disabled={market.listings.length === 0}
              onPress={() => setPlanning(true)}
              testID="upgrade-plan"
            />
            {bargains.length === 0 ? null : (
              <ThemedButton
                label={words.addBargains(bargains.length)}
                accessibilityLabel={words.addBargainsA11y(bargains.length)}
                variant="quiet"
                onPress={addBargains}
                testID="upgrade-add-bargains"
              />
            )}
          </View>
          {rows.length === 0 && market.phase !== 'running' ? (
            <Notice text={words.nothingInRange} testID="upgrade-nothing" />
          ) : null}
        </View>
      ) : (
        <View style={styles.section}>
          <Notice text={words.nothingYet} testID="upgrade-idle" />
        </View>
      )}
    </View>
  );

  return (
    <PushedScreen>
      <AppBar title={words.title} actions={[you]} />
      <View style={styles.fill}>
        <View style={styles.fill}>
          <FlashList
            ref={listRef}
            onScroll={(event) => {
              const down = event.nativeEvent.contentOffset.y > SHOW_TOP_BUTTON_AFTER;
              setFarDown((current) => (current === down ? current : down));
            }}
            scrollEventThrottle={100}
            data={rows}
            extraData={selected}
            keyExtractor={(row) => row.ui.key}
            renderItem={({ item }) => {
              const isSelected = selected.has(item.ui.key);
              // Two listings of one piece at one price differ only here, spoken too.
              const spoken = `${item.ui.label}, ${item.ui.facts}`;
              const a11y = isSelected ? words.unselectA11y(spoken) : words.selectA11y(spoken);
              return (
                <SelectableRow
                  title={item.ui.label}
                  price={item.ui.price}
                  lines={[
                    { text: item.ui.detail },
                    { text: item.ui.facts },
                    {
                      text: item.ui.band,
                      tone: item.scored.band === 'optimum' ? 'primary' : 'muted',
                    },
                  ]}
                  accessibilityLabel={a11y}
                  onPress={() => toggle(item.ui.key)}
                  testID={`upgrade-row-${item.ui.key}`}
                  priceTestID={`upgrade-price-${item.ui.key}`}
                  toggle={{
                    label: isSelected ? words.selected : words.select,
                    accessibilityLabel: a11y,
                    selected: isSelected,
                    onPress: () => toggle(item.ui.key),
                    testID: `upgrade-select-${item.ui.key}`,
                  }}
                />
              );
            }}
            ListHeaderComponent={listHeader}
            // The rows change under a ceiling as it is typed: the field must stay where it is.
            maintainVisibleContentPosition={KEEP_OFFSET}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.list}
            testID="upgrade-list"
          />
          {farDown ? (
            <View style={styles.toTop}>
              <ThemedButton
                label={words.toTop}
                accessibilityLabel={words.toTopA11y}
                variant="secondary"
                onPress={() => listRef.current?.scrollToOffset({ offset: 0, animated: true })}
                testID="upgrade-to-top"
              />
            </View>
          ) : null}
          {toast.host}
        </View>
        {chosen.length === 0 ? null : (
          <SelectionBar
            testID="upgrade-bar"
            title={selectionTitle(chosen)}
            confirm={{
              label: words.buy,
              accessibilityLabel: words.buyA11y,
              onPress: () => setBuying(upgradePlan(chosen, catalog)),
              testID: 'upgrade-buy',
            }}
            clear={{
              label: words.clear,
              accessibilityLabel: words.clearA11y,
              onPress: () => setSelected(new Set()),
              testID: 'upgrade-clear',
            }}
          >
            <ThemedText variant="bodySmall" tone="muted" testID="upgrade-bar-note">
              {words.barNote}
            </ThemedText>
          </SelectionBar>
        )}
        {planning ? (
          <PlannerSheet
            base={base}
            levels={levels}
            catalog={catalog}
            costs={costs}
            offers={plannerOffers}
            onSelect={(ids) => setSelected(new Set(ids))}
            onClose={() => setPlanning(false)}
          />
        ) : null}
        {buying === null ? null : (
          <BatchSheet
            planet={planet}
            plan={buying}
            barLines={
              <ThemedText variant="bodySmall" tone="muted" testID="upgrade-bar-note">
                {words.barNote}
              </ThemedText>
            }
            onClose={() => setBuying(null)}
            onOpenYou={() => {
              setBuying(null);
              router.push('/you/wallet');
            }}
            onBought={bought}
          />
        )}
      </View>
    </PushedScreen>
  );
}

const KEEP_OFFSET = { disabled: true } as const;
const FOLD = 18;

const styles = StyleSheet.create({
  fill: { flex: 1 },
  centred: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space[12],
    paddingHorizontal: layout.screenGutter,
  },
  list: { paddingBottom: space[40] },
  section: { paddingHorizontal: layout.screenGutter, paddingVertical: space[10], gap: space[8] },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[12] },
  chips: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space[8], rowGap: space[4] },
  fold: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[8],
    minHeight: layout.minTouchTarget,
    paddingHorizontal: layout.screenGutter,
    paddingVertical: space[8],
    borderTopWidth: 1,
    borderBottomWidth: 1,
  },
  foldTitle: { flex: 1 },
  filtersBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[8],
    minHeight: layout.minTouchTarget,
  },
  open: { transform: [{ rotate: '90deg' }] },
  fields: { paddingHorizontal: layout.screenGutter, gap: space[16], paddingTop: space[12] },
  grade: { gap: space[12] },
  // Its own row under the list, not laid over it (W8).
  toTop: {
    alignItems: 'flex-end',
    paddingHorizontal: layout.screenGutter,
    paddingVertical: space[8],
  },
});
