/**
 * One player in the ladder.
 *
 * Memoised, and the screen is not (ARCHITECTURE.md §8): every row re-renders on every list
 * update otherwise, and the roster is the surface where that shows. `onPress` takes the id
 * so the callback stays stable across the whole list rather than being rebuilt per row.
 *
 * The whole row is one accessibility node with one label. Left ungrouped it is five swipe
 * stops per player, which on a 15-player ladder is 75 stops to reach the bottom — the
 * grouping ROADMAP.md Phase 6 asks for, done here because building it in costs nothing and
 * retrofitting it costs a pass over every screen.
 *
 * ## The swipe (ADR-0027)
 *
 * Dragging the row **left** records a win against that player and **right** records a loss.
 * Three things about it are deliberate:
 *
 * - **It is not the only way.** The same two acts are `accessibilityActions`, because a
 *   horizontal drag is invisible to TalkBack and unavailable to anyone using a switch. The
 *   actions are also what the tests drive: a gesture needs a touch pipeline no Node
 *   renderer has, so a test that "swiped" would be a test of the mock.
 * - **It activates late.** The row lives inside a vertically scrolling list, so the pan
 *   claims the touch only after a clearly horizontal movement and gives up entirely on a
 *   vertical one. Otherwise every scroll that began on a row would fight it.
 * - **It commits on distance, not on velocity.** A drag that ends short of
 *   `COMMIT_DISTANCE` springs back having written nothing, which is the only undo an
 *   increment has.
 */

import { memo, useCallback, useMemo } from 'react';
import {
  StyleSheet,
  View,
  type AccessibilityActionEvent,
  type AccessibilityActionInfo,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  clamp,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { ListRow, RecordText, ThemedText, layout, useTheme } from '@/core/design-system';
import type { MatchOutcome, PlayerId } from '@/core/model';

import type { RosterRowUi } from './rosterUiState';
import { rosterStrings } from './strings';

export interface RosterRowProps {
  row: RosterRowUi;
  onPress: (id: PlayerId) => void;
  /** One match, from the swipe or from the row's accessibility action. */
  onRecord: (id: PlayerId, outcome: MatchOutcome) => void;
}

/** How far the row must travel before letting go counts as a result. */
const COMMIT_DISTANCE = 96;

/** ...and how far it can be dragged at all, so the row never leaves the screen. */
const MAX_TRAVEL = 132;

/**
 * How far a finger may wander before the pan takes the touch from the list's scroll. Small
 * enough that a deliberate sideways drag feels immediate, large enough that a thumb rolling
 * off a vertical flick does not record a match.
 */
const ACTIVATION_SLOP = 16;

const RETURN_MS = 180;

const RECORD_ACTIONS: readonly AccessibilityActionInfo[] = [
  { name: 'recordWin', label: rosterStrings.recordWinAction },
  { name: 'recordLoss', label: rosterStrings.recordLossAction },
];

// `isLocal` is announced but not drawn — see the note on `RosterRowUi.isLocal`. A row the user
// can edit and one they cannot must not be indistinguishable to a screen reader just because
// the design has no badge for the difference yet.
const announce = (row: RosterRowUi): string =>
  rosterStrings.rowAnnouncement({
    rank: Number(row.rankLabel),
    name: row.name,
    isViewer: row.isViewer,
    isLocal: row.isLocal,
    combatPower: row.combatPowerExact,
    score: row.scoreLabel,
    record: row.record,
  });

export const RosterRow = memo(function RosterRow({ row, onPress, onRecord }: RosterRowProps) {
  const { color } = useTheme();
  const travel = useSharedValue(0);

  const record = useCallback(
    (outcome: MatchOutcome) => onRecord(row.id, outcome),
    [onRecord, row.id],
  );

  const pan = useMemo(
    () =>
      Gesture.Pan()
        .enabled(row.canRecord)
        .activeOffsetX([-ACTIVATION_SLOP, ACTIVATION_SLOP])
        .failOffsetY([-ACTIVATION_SLOP, ACTIVATION_SLOP])
        .onChange((event) => {
          travel.value = clamp(travel.value + event.changeX, -MAX_TRAVEL, MAX_TRAVEL);
        })
        .onEnd(() => {
          if (travel.value <= -COMMIT_DISTANCE) runOnJS(record)('WIN');
          else if (travel.value >= COMMIT_DISTANCE) runOnJS(record)('LOSS');
        })
        // `onFinalize` rather than the end of `onEnd`, so a gesture the system cancels
        // mid-drag — an incoming call, a navigation — still puts the row back.
        .onFinalize(() => {
          travel.value = withTiming(0, { duration: RETURN_MS });
        }),
    [row.canRecord, record, travel],
  );

  const slider = useAnimatedStyle(() => ({ transform: [{ translateX: travel.value }] }));

  // Each label fades in with the drag that reveals it and is fully opaque exactly when
  // letting go would commit — so the row says what it is about to do before it does it.
  const winAction = useAnimatedStyle(() => ({
    opacity: travel.value < 0 ? Math.min(-travel.value / COMMIT_DISTANCE, 1) : 0,
  }));
  const lossAction = useAnimatedStyle(() => ({
    opacity: travel.value > 0 ? Math.min(travel.value / COMMIT_DISTANCE, 1) : 0,
  }));

  const onAccessibilityAction = useCallback(
    (event: AccessibilityActionEvent) => {
      if (event.nativeEvent.actionName === 'recordWin') record('WIN');
      else if (event.nativeEvent.actionName === 'recordLoss') record('LOSS');
    },
    [record],
  );

  // Opaque, so the labels behind show only through the gap the drag opens.
  const opaque = { backgroundColor: color.background };

  return (
    <View style={opaque}>
      {row.canRecord ? (
        // Behind the row and inert: the labels are what the drag uncovers, and a screen
        // reader reaches the same two acts through the actions on the row itself.
        <View style={styles.actions} pointerEvents="none" importantForAccessibility="no">
          <Animated.View style={[styles.action, lossAction]}>
            <ThemedText variant="labelStrong" tone="negative" testID={`roster-row-loss-${row.id}`}>
              {rosterStrings.lossLabel}
            </ThemedText>
          </Animated.View>
          <Animated.View style={[styles.action, winAction]}>
            <ThemedText variant="labelStrong" tone="accent" testID={`roster-row-win-${row.id}`}>
              {rosterStrings.winLabel}
            </ThemedText>
          </Animated.View>
        </View>
      ) : null}

      <GestureDetector gesture={pan}>
        <Animated.View style={[opaque, slider]}>
          <ListRow
            accessibilityLabel={announce(row)}
            accessibilityHint={row.canRecord ? rosterStrings.swipeHint : undefined}
            accessibilityActions={row.canRecord ? RECORD_ACTIONS : undefined}
            onAccessibilityAction={row.canRecord ? onAccessibilityAction : undefined}
            onPress={() => onPress(row.id)}
            // The viewer is a row like anyone else (ADR-0008) — marked, not lifted out.
            selected={row.isViewer}
            testID={`roster-row-${row.id}`}
            title={row.name}
            titleTestID="roster-row-name"
            leading={
              <ThemedText variant="displayRank" tone="accent" testID="roster-row-rank">
                {row.rankLabel}
              </ThemedText>
            }
            subtitle={
              <ThemedText variant="numericSmall" tone="muted">
                {rosterStrings.combatPower(row.combatPowerExact)}
              </ThemedText>
            }
            trailing={
              <>
                {row.record === null ? null : (
                  <RecordText wins={row.record.wins} losses={row.record.losses} />
                )}
                <ThemedText variant="bodySmall" tone="muted">
                  {row.scoreLabel}
                </ThemedText>
              </>
            }
          />
        </Animated.View>
      </GestureDetector>
    </View>
  );
});

const styles = StyleSheet.create({
  actions: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: layout.screenGutter,
  },
  action: { justifyContent: 'center' },
});
