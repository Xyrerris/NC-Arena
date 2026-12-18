/**
 * An offer in a list that can be put in a selection: what it is, its price, what is said about it,
 * and the Select control. The row's body and the control are two targets; what the body does is the
 * screen's (open the offer, or toggle it too). Past `STACK_FONT_SCALE` the control goes under the
 * text, which keeps the whole width.
 */

import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { STACK_FONT_SCALE } from './fontScaleRules';
import { Icon } from './Icon';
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
  /** The body opens something (a purchase), not the selection: a chevron says so. */
  opens?: boolean;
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
  opens = false,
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
        <View style={styles.priceRow}>
          <ThemedText variant="numericMedium" tone="primary" testID={priceTestID}>
            {price}
          </ThemedText>
          {opens ? <Icon name="chevron" tone="muted" size={OPENS_SIZE} /> : null}
        </View>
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

const OPENS_SIZE = 16;

const styles = StyleSheet.create({
  priceRow: { flexDirection: 'row', alignItems: 'center', gap: space[4], flexWrap: 'wrap' },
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
