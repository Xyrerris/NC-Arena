/**
 * The text-plus-check control that puts a row in a selection: the word changes and a check
 * appears, so colour is never the only signal.
 */

import { Pressable, StyleSheet } from 'react-native';

import { Icon } from './Icon';
import { ThemedText } from './ThemedText';
import { layout, space } from './tokens';
import { useTheme } from './useTheme';

export interface SelectToggleProps {
  label: string;
  /** Says what is selected, which the visible word does not. */
  accessibilityLabel: string;
  selected: boolean;
  onPress: () => void;
  testID?: string;
}

const CHECK = 18;

export function SelectToggle({
  label,
  accessibilityLabel,
  selected,
  onPress,
  testID,
}: SelectToggleProps) {
  const { color } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [styles.root, pressed && { backgroundColor: color.fill }]}
      testID={testID}
    >
      {selected ? <Icon name="check" tone="accent" size={CHECK} /> : null}
      <ThemedText variant="titleTiny" tone={selected ? 'primary' : 'accent'}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space[6],
    minHeight: layout.minTouchTarget,
    minWidth: layout.minTouchTarget,
    paddingHorizontal: space[4],
  },
});
