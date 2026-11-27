/**
 * An offer in a list that can be put in a selection: what it is, its price, what is said about it,
 * and the Select control. The row's body and the control are two targets; what the body does is the
 * screen's (open the offer, or toggle it too). Past `STACK_FONT_SCALE` the control goes under the
 * text, which keeps the whole width.
 */

import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { STACK_FONT_SCALE } from './fontScaleRules';
import { SelectToggle, type SelectToggleProps } from './SelectToggle';
import { ThemedText } from './ThemedText';
import type { ThemeTone } from './themeTone';
import { layout, space } from './tokens';
import { useTheme } from './useTheme';

export interface SelectableRowProps {
  title: string;
  price: string;
  lines: readonly { text: string; tone?: ThemeTone }[];
  /** What pressing the body does, as a screen reader says it. */
  accessibilityLabel: string;
  onPress: () => void;
  toggle: SelectToggleProps;
  testID?: string;
  priceTestID?: string;
}

export function SelectableRow({
  title,
  price,
  lines,
  accessibilityLabel,
  onPress,
  toggle,
  testID,
  priceTestID,
}: SelectableRowProps) {
  const { color } = useTheme();
  const stacked = useWindowDimensions().fontScale >= STACK_FONT_SCALE;
  return (
    <View
      style={[
        styles.root,
        stacked && styles.stacked,
        { borderBottomColor: color.divider },
        toggle.selected && { backgroundColor: color.accentWashFaint },
      ]}
    >
      {toggle.selected ? <View style={[styles.edge, { backgroundColor: color.accent }]} /> : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        onPress={onPress}
        style={stacked ? styles.bodyStacked : styles.body}
        testID={testID}
      >
        <ThemedText variant="titleMedium" tone="primary">
          {title}
        </ThemedText>
        <ThemedText variant="numericMedium" tone="primary" testID={priceTestID}>
          {price}
        </ThemedText>
        {lines.map((line, index) => (
          // By position: two lines may well say the same thing.
          <ThemedText key={index} variant="bodySmall" tone={line.tone ?? 'muted'}>
            {line.text}
          </ThemedText>
        ))}
      </Pressable>
      <SelectToggle {...toggle} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[10],
    paddingHorizontal: layout.screenGutter,
    paddingVertical: space[10],
    borderBottomWidth: 1,
  },
  stacked: { flexDirection: 'column', alignItems: 'flex-start', gap: space[4] },
  edge: { position: 'absolute', top: 0, bottom: 0, left: 0, width: space[2] },
  body: { flex: 1, minHeight: layout.minTouchTarget, justifyContent: 'center', gap: space[2] },
  bodyStacked: { alignSelf: 'stretch', gap: space[2] },
});
