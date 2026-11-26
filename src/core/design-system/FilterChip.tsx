/**
 * A choice among a few: the pill is small, the pressable around it is 48 dp both ways. The chosen
 * one has a check as well as its wash, so colour is never the only signal.
 *
 * It takes over `SortChip`'s place as the screens move; until then both exist.
 */

import { Pressable, StyleSheet, View } from 'react-native';

import { Icon } from './Icon';
import { ThemedText } from './ThemedText';
import { layout, radius, space } from './tokens';
import { useTheme } from './useTheme';

const CHECK_SIZE = 14;
const CHECK_STROKE = 2.4;

export interface FilterChipProps {
  label: string;
  /** Said instead of `label` when the visible word alone does not say what it acts on. */
  accessibilityLabel?: string;
  selected: boolean;
  onPress: () => void;
  testID?: string;
}

export function FilterChip({
  label,
  accessibilityLabel,
  selected,
  onPress,
  testID,
}: FilterChipProps) {
  const { color } = useTheme();
  return (
    <Pressable
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={styles.target}
      testID={testID}
    >
      <View style={[styles.pill, { backgroundColor: selected ? color.accentWash : color.fill }]}>
        {selected ? (
          <Icon name="check" tone="accent" size={CHECK_SIZE} strokeWidth={CHECK_STROKE} />
        ) : null}
        <ThemedText variant="label" tone={selected ? 'primary' : 'strong'}>
          {label}
        </ThemedText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  target: {
    minHeight: layout.minTouchTarget,
    minWidth: layout.minTouchTarget,
    justifyContent: 'center',
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: space[6],
    paddingVertical: space[8],
    paddingHorizontal: space[14],
    borderRadius: radius.pill,
  },
});
