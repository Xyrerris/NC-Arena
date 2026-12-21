/**
 * One stat as a hairline row: its name, the exact value and the rounded one. Both are required,
 * pre-formatted, and never ellipsised (ARCHITECTURE.md §2.5): from `STACK_FONT_SCALE` the name
 * takes its own line so the numbers get the width.
 */

import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { STACK_FONT_SCALE } from './fontScaleRules';
import { ThemedText } from './ThemedText';
import { layout, space } from './tokens';
import { useTheme } from './useTheme';

export interface StatLineProps {
  label: string;
  exact: string;
  short: string;
  testID?: string;
}

/** Columns that follow the live text size, so the values line up from row to row. */
const LABEL_COLUMN = layout.minTouchTarget;
const SHORT_COLUMN = space[56];

export function StatLine({ label, exact, short, testID }: StatLineProps) {
  const { color } = useTheme();
  const { fontScale } = useWindowDimensions();
  const stacked = fontScale >= STACK_FONT_SCALE;
  return (
    // One swipe stop per stat.
    <View
      accessible
      accessibilityLabel={`${label}, ${exact}`}
      style={[styles.root, stacked && styles.stacked, { borderBottomColor: color.divider }]}
      testID={testID}
    >
      <ThemedText
        variant="label"
        tone="muted"
        // A minimum, not a width: the name is about as wide as the column near 1.45x, and a
        // fixed width broke "CRIT" into "CRI" and "T" there. Never shrinks, so it never wraps.
        style={stacked ? undefined : { minWidth: LABEL_COLUMN * fontScale, flexShrink: 0 }}
      >
        {label}
      </ThemedText>
      {/* The exact value never shrinks: the rounded one drops under it when both do not fit.
          A shrinking one was broken by Android in the middle of its digits. */}
      <View style={[styles.values, !stacked && styles.rest]}>
        <ThemedText variant="numericMedium" tone="primary" align="right" style={styles.exact}>
          {exact}
        </ThemedText>
        <ThemedText
          variant="numericSmall"
          tone="muted"
          align="right"
          style={stacked ? undefined : { minWidth: SHORT_COLUMN * fontScale }}
        >
          {short}
        </ThemedText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[10],
    minHeight: layout.minTouchTarget,
    paddingVertical: space[12],
    paddingHorizontal: layout.screenGutter,
    borderBottomWidth: 1,
  },
  stacked: { flexDirection: 'column', alignItems: 'stretch', gap: space[2] },
  rest: { flex: 1 },
  values: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    justifyContent: 'flex-end',
    columnGap: space[10],
    rowGap: space[2],
  },
  exact: { flexGrow: 1, flexShrink: 0, maxWidth: '100%' },
});
