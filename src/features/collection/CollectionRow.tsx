/**
 * One collection in the list: what it is, where it stands, what it gives, and the one thing
 * the user can do about it.
 *
 * Memoised, and the screen is not (ARCHITECTURE.md §8): `onAction` takes the id so one callback
 * serves the whole list instead of one per row.
 */

import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import { Icon, ThemedButton, ThemedText, layout, space, useTheme } from '@/core/design-system';

import type { CollectionRowUi } from './collectionUiState';
import { SkillMark } from './SkillMark';

export interface CollectionRowProps {
  row: CollectionRowUi;
  onAction: (collectionId: number, ticked: boolean) => void;
  /** Opens the market sheet for the collection. Absent, the row has no market button. */
  onMarket?: (collectionId: number) => void;
}

const CHECK = 14;
const CHECK_STROKE = 2.4;

function CollectionRowView({ row, onAction, onMarket }: CollectionRowProps) {
  const { color } = useTheme();
  return (
    <View
      style={[styles.row, { borderBottomColor: color.divider }]}
      testID={`collection-row-${row.collectionId}`}
    >
      <View style={styles.titleLine}>
        <ThemedText variant="titleMedium" tone="primary">
          {row.title}
        </ThemedText>
        <ThemedText variant="numericSmall" tone="muted">
          {row.itemCountLabel}
        </ThemedText>
      </View>

      <ThemedText
        variant="bodyMessage"
        tone={row.statusTone}
        testID={`collection-status-${row.collectionId}`}
      >
        {row.statusLabel}
      </ThemedText>

      <ThemedText variant="bodySmall" tone="muted">
        {row.bonusText}
      </ThemedText>
      {row.ownedSummary === null ? null : (
        <ThemedText
          variant="label"
          tone="primary"
          testID={`collection-owned-summary-${row.collectionId}`}
        >
          {row.ownedSummary}
        </ThemedText>
      )}
      <View>
        {row.items.map((item) => (
          <View
            key={item.key}
            style={styles.item}
            accessible
            accessibilityLabel={item.a11y}
            testID={`collection-requirement-${row.collectionId}-${item.key}`}
          >
            <SkillMark shown={item.needsSkill} />
            <ThemedText variant="numericSmall" tone="muted" style={styles.itemText}>
              {item.label}
            </ThemedText>
            {item.ownedText === null ? null : (
              <View style={styles.owned}>
                {item.owned ? (
                  <Icon name="check" tone="accent" size={CHECK} strokeWidth={CHECK_STROKE} />
                ) : null}
                <ThemedText
                  variant="labelSmall"
                  tone={item.owned ? 'primary' : 'muted'}
                  testID={`collection-owned-${row.collectionId}-${item.key}`}
                >
                  {item.ownedText}
                </ThemedText>
              </View>
            )}
          </View>
        ))}
      </View>

      {row.marketNote === null ? null : (
        <ThemedText
          variant="bodySmall"
          tone="muted"
          testID={`collection-market-note-${row.collectionId}`}
        >
          {row.marketNote}
        </ThemedText>
      )}

      <View style={styles.actions}>
        {row.market === null || onMarket === undefined ? null : (
          <ThemedButton
            label={row.market.label}
            accessibilityLabel={row.market.a11y}
            variant="secondary"
            onPress={() => onMarket(row.collectionId)}
            testID={`collection-market-${row.collectionId}`}
          />
        )}

        {row.action === null ? null : (
          <ThemedButton
            label={row.action.label}
            accessibilityLabel={row.action.a11y}
            variant="quiet"
            onPress={() => onAction(row.collectionId, row.action?.tick ?? false)}
            testID={`collection-action-${row.collectionId}`}
          />
        )}
      </View>
    </View>
  );
}

export const CollectionRowItem = memo(CollectionRowView);

const styles = StyleSheet.create({
  row: {
    paddingHorizontal: layout.screenGutter,
    paddingVertical: space[14],
    borderBottomWidth: 1,
    gap: space[6],
  },
  item: { flexDirection: 'row', alignItems: 'center', gap: space[8], paddingVertical: space[4] },
  // Takes the rest of the line and wraps inside it, so a long name at 200 % font scale grows the
  // row downward instead of pushing the mark off the edge.
  itemText: { flex: 1 },
  owned: { flexDirection: 'row', alignItems: 'center', gap: space[4] },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: space[16],
    paddingTop: space[4],
  },
  titleLine: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: space[10],
  },
});
