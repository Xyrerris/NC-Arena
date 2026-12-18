/**
 * The upgrade planner (the upgrade plan, phase 5): pick one of your pieces and a level, and see what
 * to buy to reach it from the material on sale. Nothing is bought here: "Select these pieces" puts the
 * plan's pieces in the list's selection, and the cart buys them like any other selection.
 *
 * Once a plan is on screen its one filled action is pinned in the footer with Close beside it as text;
 * in every other state the header carries Close.
 */

import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import {
  planUpgrade,
  type BaseExpByItem,
  type EnhancementCosts,
  type EnhancementExp,
  type EquipmentCatalog,
  type ScoredMaterial,
} from '@/core/collection';
import {
  FilterChip,
  IconButton,
  Sheet,
  SheetActions,
  StatusLine,
  ThemedButton,
  ThemedText,
  layout,
  space,
  useTheme,
} from '@/core/design-system';

import {
  clampTarget,
  pieceDetail,
  pieceTitle,
  piecesInSlot,
  planSentences,
  plannablePieces,
} from './plannerUiState';
import { upgradeStrings as words } from './strings';
import { useOwnedEquipment } from './useOwnedEquipment';
import { SLOTS } from './upgradeUiState';

export interface PlannerSheetProps {
  base: BaseExpByItem;
  levels: EnhancementExp;
  catalog: EquipmentCatalog;
  costs: EnhancementCosts;
  /** The offers in range, best first: what the plan buys from. */
  offers: readonly ScoredMaterial[];
  /** The listings of the plan, to be selected in the list. */
  onSelect: (productIds: readonly string[]) => void;
  onClose: () => void;
}

export function PlannerSheet({
  base,
  levels,
  catalog,
  costs,
  offers,
  onSelect,
  onClose,
}: PlannerSheetProps) {
  const { color } = useTheme();
  const bag = useOwnedEquipment(true);
  const pieces = useMemo(
    () => (bag.status === 'ready' ? plannablePieces(bag.equipment, base, levels, catalog) : []),
    [bag, base, levels, catalog],
  );
  const [chosenId, setChosenId] = useState<string | null>(null);
  const [wanted, setWanted] = useState<number | null>(null);
  const [slot, setSlot] = useState<string | null>(null);
  // Once a piece is chosen the list folds away; "Change" brings it back.
  const [listOpen, setListOpen] = useState(true);

  const chosen = pieces.find((candidate) => candidate.piece.tradableId === chosenId) ?? null;
  const showList = chosen === null || listOpen;
  const to =
    chosen === null
      ? null
      : clampTarget(wanted ?? chosen.piece.level + 1, chosen.piece.level, chosen.max);
  const plan = useMemo(
    () =>
      chosen === null || to === null
        ? null
        : planUpgrade(
            { itemId: chosen.piece.itemId, level: chosen.piece.level, exp: chosen.piece.exp },
            to,
            offers,
            base,
            levels,
            costs,
          ),
    [chosen, to, offers, base, levels, costs],
  );
  const shown = useMemo(() => piecesInSlot(pieces, slot), [pieces, slot]);

  const close = (
    <ThemedButton
      label={words.plannerClose}
      accessibilityLabel={words.plannerCloseA11y}
      variant="quiet"
      onPress={onClose}
      testID="planner-close"
    />
  );
  // The one filled action, pinned with its way out, from the moment there is a plan to select.
  const ending =
    plan === null
      ? {
          close: {
            label: words.plannerClose,
            accessibilityLabel: words.plannerCloseA11y,
            testID: 'planner-close',
          },
        }
      : {
          footer: (
            <SheetActions
              primary={
                <ThemedButton
                  label={words.planSelect}
                  accessibilityLabel={words.planSelectA11y}
                  disabled={plan.picks.length === 0}
                  onPress={() => {
                    onSelect(plan.picks.map((pick) => pick.listing.productId));
                    onClose();
                  }}
                  testID="planner-select"
                />
              }
              way={close}
            />
          ),
        };

  return (
    <Sheet title={words.plannerTitle} onClose={onClose} testID="planner-sheet" {...ending}>
      {bag.status === 'idle' || bag.status === 'loading' ? (
        <StatusLine kind="accent" live testID="planner-loading">
          {words.plannerReading}
        </StatusLine>
      ) : bag.status === 'no-avatar' ? (
        <StatusLine kind="negative" testID="planner-no-avatar">
          {words.plannerNoAvatar}
        </StatusLine>
      ) : bag.status === 'failed' ? (
        <View style={styles.block}>
          <StatusLine kind="negative" live testID="planner-failed">
            {bag.reason === 'OFFLINE' ? words.plannerOffline : words.plannerFailed}
          </StatusLine>
          <View style={styles.row}>
            <ThemedButton
              label={words.plannerRetry}
              variant="secondary"
              onPress={bag.retry}
              testID="planner-retry"
            />
          </View>
        </View>
      ) : pieces.length === 0 ? (
        <StatusLine kind="neutral" testID="planner-none">
          {words.plannerNone}
        </StatusLine>
      ) : (
        <>
          {showList ? (
            <>
              <ThemedText variant="bodyMedium" tone="primary">
                {words.plannerPick}
              </ThemedText>
              <View style={styles.chips}>
                <FilterChip
                  label={words.slotAll}
                  accessibilityLabel={words.slotAllA11y}
                  selected={slot === null}
                  onPress={() => setSlot(null)}
                  testID="planner-slot-all"
                />
                {SLOTS.map((value) => (
                  <FilterChip
                    key={value}
                    label={words.slotChip(value)}
                    accessibilityLabel={words.slotChipA11y(value)}
                    selected={slot === value}
                    onPress={() => setSlot(value)}
                    testID={`planner-slot-${value}`}
                  />
                ))}
              </View>
              {shown.length === 0 ? (
                <StatusLine kind="neutral" testID="planner-none-in-slot">
                  {words.plannerNoneInSlot}
                </StatusLine>
              ) : null}
              <View>
                {shown.map((candidate) => {
                  const selected = candidate.piece.tradableId === chosenId;
                  return (
                    <Pressable
                      key={candidate.piece.tradableId}
                      style={({ pressed }) => [
                        styles.piece,
                        { borderBottomColor: color.divider },
                        selected && { backgroundColor: color.accentWashFaint },
                        pressed && { backgroundColor: color.fill },
                      ]}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      accessibilityLabel={words.plannerPieceA11y(candidate.label)}
                      onPress={() => {
                        setChosenId(candidate.piece.tradableId);
                        setWanted(null);
                        setListOpen(false);
                      }}
                      testID={`planner-piece-${candidate.piece.tradableId}`}
                    >
                      <ThemedText variant="bodyMedium" tone={selected ? 'accent' : 'primary'}>
                        {pieceTitle(candidate)}
                      </ThemedText>
                      <ThemedText variant="bodySmall" tone="muted">
                        {pieceDetail(candidate)}
                      </ThemedText>
                    </Pressable>
                  );
                })}
              </View>
            </>
          ) : chosen === null ? null : (
            <View style={styles.chosen}>
              <View style={styles.grow}>
                <ThemedText variant="bodyMedium" tone="accent" testID="planner-chosen">
                  {pieceTitle(chosen)}
                </ThemedText>
                <ThemedText variant="bodySmall" tone="muted" testID="planner-chosen-detail">
                  {pieceDetail(chosen)}
                </ThemedText>
              </View>
              <ThemedButton
                label={words.plannerChange}
                accessibilityLabel={words.plannerChangeA11y}
                variant="quiet"
                onPress={() => setListOpen(true)}
                testID="planner-change"
              />
            </View>
          )}

          {chosen === null || to === null ? null : (
            <View style={styles.block}>
              <View style={styles.stepper}>
                <IconButton
                  icon="minus"
                  variant="tonal"
                  accessibilityLabel={words.plannerLowerA11y}
                  disabled={to <= chosen.piece.level + 1}
                  onPress={() => setWanted(to - 1)}
                  testID="planner-lower"
                />
                <ThemedText
                  variant="titleMedium"
                  tone="primary"
                  style={styles.grow}
                  testID="planner-target"
                >
                  {words.plannerTarget(to)}
                </ThemedText>
                <IconButton
                  icon="plus"
                  variant="tonal"
                  accessibilityLabel={words.plannerHigherA11y}
                  disabled={to >= chosen.max}
                  onPress={() => setWanted(to + 1)}
                  testID="planner-higher"
                />
              </View>
              {plan === null
                ? null
                : planSentences(plan).map((line, index) =>
                    line.role === 'negative' ? (
                      <StatusLine key={line.text} kind="negative" testID={`planner-line-${index}`}>
                        {line.text}
                      </StatusLine>
                    ) : (
                      <ThemedText
                        key={line.text}
                        variant={
                          line.role === 'caption'
                            ? 'bodySmall'
                            : line.role === 'total'
                              ? 'titleMedium'
                              : 'bodyMedium'
                        }
                        tone={line.role === 'caption' ? 'muted' : 'primary'}
                        testID={`planner-line-${index}`}
                      >
                        {line.text}
                      </ThemedText>
                    ),
                  )}
            </View>
          )}
        </>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  block: { gap: space[8] },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[8] },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space[8] },
  chosen: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[8] },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: space[12] },
  // The chosen piece's line wraps; the target text only shrinks, so − and + stay beside it.
  grow: { flexShrink: 1 },
  piece: {
    minHeight: layout.minTouchTarget,
    justifyContent: 'center',
    paddingVertical: space[4],
    borderBottomWidth: 1,
  },
});
