/**
 * A flat bar of done against total. One accessible element: a screen reader gets the label and
 * the percentage. It replaced the old animated `ProgressBar`, which is gone.
 *
 * Two flexed segments rather than a width: the ratio is the layout, so there is no percentage to
 * format and nothing to round (ARCHITECTURE.md §2.2).
 */

import { StyleSheet, View } from 'react-native';

import { radius, space } from './tokens';
import { useTheme } from './useTheme';

export interface MeterProps {
  /** Done over total, 0 to 1; anything outside is held to it. */
  fraction: number;
  accessibilityLabel: string;
  testID?: string;
}

const clamp = (fraction: number): number =>
  Number.isFinite(fraction) ? Math.max(0, Math.min(1, fraction)) : 0;

export function Meter({ fraction, accessibilityLabel, testID }: MeterProps) {
  const { color } = useTheme();
  const filled = clamp(fraction);
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(filled * 100) }}
      style={[styles.track, { backgroundColor: color.fill }]}
      testID={testID}
    >
      <View style={{ flex: filled, backgroundColor: color.accent }} />
      <View style={{ flex: 1 - filled }} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    height: space[6],
    borderRadius: radius.pill,
    overflow: 'hidden',
  },
});
