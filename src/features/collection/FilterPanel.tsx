/**
 * The collection screen's filters, folded (ADR-0044).
 *
 * They were three rows of chips always on show: status, then rewards, then the sort, with no
 * telling which narrowed what. Now one line says what is narrowing the list and opens the panel;
 * inside, three sections — status, category (with the equipment types under Equipment) and
 * rewards — each folds on its own and says what it holds while folded. Status starts open because
 * it is the one people change most; the others open when asked.
 *
 * The sort is not a filter and stays outside, always one tap away.
 */

import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ITEM_CATEGORIES } from '@/core/collection';
import {
  FilterChip,
  Icon,
  ThemedButton,
  ThemedText,
  layout,
  space,
  useTheme,
} from '@/core/design-system';

import {
  CATEGORY_LABEL,
  FILTER_OPTIONS,
  categorySummary,
  filterSummary,
  statsSummary,
} from './collectionUiState';
import { collectionStrings as words } from './strings';
import type { CollectionController } from './useCollection';

type SectionName = 'status' | 'category' | 'stats';

/**
 * What is unfolded. The screen holds it: the panel lives in each view's list header, so state of
 * its own would be lost on every change of view.
 */
export function useFilterFold() {
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState<Record<SectionName, boolean>>({
    status: true,
    category: false,
    stats: false,
  });
  const toggle = (): void => setOpen((current) => !current);
  const toggleSection = (name: SectionName): void =>
    setExpanded((current) => ({ ...current, [name]: !current[name] }));
  return { open, toggle, expanded, toggleSection };
}

export type FilterFold = ReturnType<typeof useFilterFold>;

export function FilterPanel({
  controller,
  fold,
}: {
  controller: CollectionController;
  fold: FilterFold;
}) {
  const { color } = useTheme();
  const { open, expanded, toggleSection } = fold;

  const inCollections = controller.view === 'COLLECTIONS';
  const hasCategories = controller.equipmentTypeOptions.length > 0;
  const hasStats = controller.statOptions.length > 0;
  if (!inCollections && !hasCategories && !hasStats) return null;

  // The status filter belongs to the collections view alone, so the items view's summary leaves it out.
  const summary = inCollections
    ? filterSummary(controller)
    : controller.categories.size === 0 && controller.stats.size === 0
      ? words.filtersNone
      : [
          controller.categories.size > 0
            ? categorySummary(controller.categories, controller.equipmentTypes)
            : null,
          controller.stats.size > 0 ? statsSummary(controller.stats) : null,
        ]
          .filter((part) => part !== null)
          .join(' · ');

  return (
    <View testID="collection-filters">
      <View style={[styles.bar, { borderBottomColor: color.divider }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${words.filtersTitle}, ${summary}. ${words.filtersToggleA11y(open)}`}
          accessibilityState={{ expanded: open }}
          onPress={fold.toggle}
          style={styles.barToggle}
          testID="collection-filters-toggle"
        >
          <ThemedText variant="label" tone="primary">
            {words.filtersTitle}
          </ThemedText>
          <ThemedText
            variant="bodySmall"
            tone="muted"
            style={styles.summary}
            testID="collection-filters-summary"
          >
            {summary}
          </ThemedText>
          <Fold open={open} />
        </Pressable>
        {controller.filtersChanged ? (
          <View style={styles.reset}>
            <ThemedButton
              label={words.filtersReset}
              accessibilityLabel={words.filtersResetA11y}
              variant="quiet"
              onPress={controller.onResetFilters}
              testID="collection-filters-reset"
            />
          </View>
        ) : null}
      </View>

      {!open ? null : (
        <View style={{ backgroundColor: color.surface }}>
          {!inCollections ? null : (
            <Section
              name="status"
              title={words.sectionStatus}
              summary={
                FILTER_OPTIONS.find((option) => option.filter === controller.filter)?.label ?? ''
              }
              open={expanded.status}
              onToggle={toggleSection}
            >
              <View style={styles.chips}>
                {FILTER_OPTIONS.map((option) => (
                  <FilterChip
                    key={option.filter}
                    label={option.label}
                    selected={controller.filter === option.filter}
                    onPress={() => controller.onFilter(option.filter)}
                    testID={`collection-filter-${option.filter}`}
                  />
                ))}
              </View>
            </Section>
          )}

          {!hasCategories ? null : (
            <Section
              name="category"
              title={words.sectionCategory}
              summary={categorySummary(controller.categories, controller.equipmentTypes)}
              open={expanded.category}
              onToggle={toggleSection}
            >
              <ThemedText variant="bodySmall" tone="muted">
                {words.categoryHint}
              </ThemedText>
              <View style={styles.chips}>
                {ITEM_CATEGORIES.map((category) => (
                  <FilterChip
                    key={category}
                    label={CATEGORY_LABEL[category]}
                    selected={controller.categories.has(category)}
                    onPress={() => controller.onCategory(category)}
                    testID={`collection-category-${category}`}
                  />
                ))}
              </View>
              {!controller.categories.has('EQUIPMENT') ? null : (
                <View style={styles.nested} testID="collection-equipment-types">
                  <ThemedText variant="bodySmall" tone="muted">
                    {words.sectionEquipment}
                  </ThemedText>
                  <View style={styles.chips}>
                    {controller.equipmentTypeOptions.map((type) => (
                      <FilterChip
                        key={type}
                        label={type}
                        selected={controller.equipmentTypes.has(type)}
                        onPress={() => controller.onEquipmentType(type)}
                        testID={`collection-equipment-${type}`}
                      />
                    ))}
                  </View>
                </View>
              )}
            </Section>
          )}

          {!hasStats ? null : (
            <Section
              name="stats"
              title={words.sectionStats}
              summary={statsSummary(controller.stats)}
              open={expanded.stats}
              onToggle={toggleSection}
            >
              <ThemedText variant="bodySmall" tone="muted">
                {words.statsHint}
              </ThemedText>
              <View style={styles.chips}>
                {controller.statOptions.map((stat) => (
                  <FilterChip
                    key={stat}
                    label={stat}
                    selected={controller.stats.has(stat)}
                    onPress={() => controller.onStat(stat)}
                    testID={`collection-stat-${stat}`}
                  />
                ))}
              </View>
            </Section>
          )}
        </View>
      )}
    </View>
  );
}

function Section({
  name,
  title,
  summary,
  open,
  onToggle,
  children,
}: {
  name: SectionName;
  title: string;
  summary: string;
  open: boolean;
  onToggle: (name: SectionName) => void;
  children: ReactNode;
}) {
  const { color } = useTheme();
  return (
    <View style={[styles.section, { borderBottomColor: color.divider }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${title}, ${summary}. ${words.sectionToggleA11y(title, open)}`}
        accessibilityState={{ expanded: open }}
        onPress={() => onToggle(name)}
        style={styles.sectionHeader}
        testID={`collection-section-${name}`}
      >
        <ThemedText variant="label" tone="strong">
          {title}
        </ThemedText>
        <ThemedText variant="bodySmall" tone="muted" style={styles.summary}>
          {summary}
        </ThemedText>
        <Fold open={open} />
      </Pressable>
      {open ? <View style={styles.sectionBody}>{children}</View> : null}
    </View>
  );
}

const FOLD = 18;

/** The glyph beside a folded line: it points down when what is under it is open. */
function Fold({ open }: { open: boolean }) {
  return (
    <View style={open ? styles.open : undefined}>
      <Icon name="chevron" tone="muted" size={FOLD} />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1 },
  barToggle: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[8],
    minHeight: layout.minTouchTarget,
    paddingHorizontal: layout.screenGutter,
    paddingVertical: space[8],
  },
  summary: { flex: 1 },
  reset: { paddingRight: layout.screenGutter },
  open: { transform: [{ rotate: '90deg' }] },
  section: { borderBottomWidth: 1 },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[8],
    minHeight: layout.minTouchTarget,
    paddingHorizontal: layout.screenGutter,
    paddingVertical: space[8],
  },
  sectionBody: {
    gap: space[4],
    paddingHorizontal: layout.screenGutter,
    paddingBottom: space[10],
  },
  nested: { gap: space[4], paddingTop: space[4] },
  chips: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space[8], rowGap: space[4] },
});
