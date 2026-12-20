/**
 * One stat compared, as a hairline row: your value and theirs, each as numbers over a bar, and
 * the delta with the word for who leads, so nothing depends on hue.
 */

import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, withTiming } from 'react-native-reanimated';

import { designStrings } from './strings';
import { ThemedText } from './ThemedText';
import { layout, radius, space } from './tokens';
import { useTheme } from './useTheme';

/** The bars grow into place on the UI thread: six rows arrive at once. */
const FILL_DURATION_MS = 420;

export interface CompareLineProps {
  label: string;
  /** Pre-formatted, both representations, for each side. */
  mine: { exact: string; short: string; fraction: number };
  theirs: { exact: string; short: string; fraction: number };
  /** `"+31,2%"`, or `"—"` where the baseline is zero. */
  delta: string;
  /** True when the opponent is stronger on this stat. */
  opponentAhead: boolean;
  /** True when the two values are equal: nobody leads. */
  tied?: boolean;
  testID?: string;
}

export function CompareLine({
  label,
  mine,
  theirs,
  delta,
  opponentAhead,
  tied = false,
  testID,
}: CompareLineProps) {
  const { color } = useTheme();
  const words = designStrings.compareBar;
  const verdict = tied ? words.even : opponentAhead ? words.theyLead : words.youLead;

  return (
    <View
      accessible
      accessibilityLabel={words.a11y({
        label,
        mine: mine.exact,
        theirs: theirs.exact,
        verdict,
        delta,
      })}
      style={[styles.root, { borderBottomColor: color.divider }]}
      testID={testID}
    >
      <View style={styles.spread}>
        <ThemedText variant="label" tone="muted">
          {label}
        </ThemedText>
        <View style={styles.pair}>
          <ThemedText variant="numericSmall" tone={opponentAhead ? 'primary' : 'accent'}>
            {delta}
          </ThemedText>
          <ThemedText variant="bodyCaption" tone="muted">
            {verdict}
          </ThemedText>
        </View>
      </View>

      <Side caption={words.you} {...mine} fill={color.compare.mine} />
      <Side caption={words.them} {...theirs} fill={color.compare.theirs} />
    </View>
  );
}

interface SideProps {
  caption: string;
  exact: string;
  short: string;
  fraction: number;
  fill: string;
}

function Side({ caption, exact, short, fraction, fill }: SideProps) {
  const { color } = useTheme();
  const filled = Math.max(0, Math.min(1, fraction));
  // Both halves animate: they split the track, so snapping one would make the bar jump.
  const fillStyle = useAnimatedStyle(
    () => ({
      flex: withTiming(filled, { duration: FILL_DURATION_MS, easing: Easing.out(Easing.cubic) }),
    }),
    [filled],
  );
  const restStyle = useAnimatedStyle(
    () => ({
      flex: withTiming(1 - filled, {
        duration: FILL_DURATION_MS,
        easing: Easing.out(Easing.cubic),
      }),
    }),
    [filled],
  );

  return (
    <View style={styles.side}>
      <View style={styles.spread}>
        <ThemedText variant="bodyCaption" tone="muted">
          {caption}
        </ThemedText>
        <View style={styles.pair}>
          <ThemedText variant="numericSmall" tone="primary" style={styles.exact}>
            {exact}
          </ThemedText>
          <ThemedText variant="numericSmall" tone="muted">
            {short}
          </ThemedText>
        </View>
      </View>
      {/* Decorative: the numbers above already carry the information. */}
      <View
        accessibilityElementsHidden
        importantForAccessibility="no"
        style={[styles.track, { backgroundColor: color.fill }]}
      >
        <Animated.View style={[{ backgroundColor: fill }, fillStyle]} />
        <Animated.View style={restStyle} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    paddingVertical: space[12],
    paddingHorizontal: layout.screenGutter,
    gap: space[6],
    borderBottomWidth: 1,
  },
  spread: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    columnGap: space[8],
    rowGap: space[2],
  },
  pair: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    justifyContent: 'flex-end',
    // Stays at the end of the line when it does not fit beside its caption.
    marginLeft: 'auto',
    columnGap: space[8],
    rowGap: space[2],
  },
  side: { gap: space[2] },
  exact: { flexShrink: 1 },
  track: { flexDirection: 'row', height: space[6], borderRadius: radius.pill, overflow: 'hidden' },
});
