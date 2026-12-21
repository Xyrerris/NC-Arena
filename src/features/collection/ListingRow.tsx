/**
 * One listing as a hairline row of a sheet: the price, and under it the lot, the combat power and
 * the seller. Pressing it opens its purchase card. Shared by the market sheet and the offer sheet,
 * whose rows are the same thing.
 */

import { Pressable, StyleSheet } from 'react-native';

import { ThemedText, space, useTheme } from '@/core/design-system';

export interface ListingRowProps {
  price: string;
  detail: string;
  accessibilityLabel: string;
  onPress: () => void;
  testID: string;
}

export function ListingRow({
  price,
  detail,
  accessibilityLabel,
  onPress,
  testID,
}: ListingRowProps) {
  const { color } = useTheme();
  return (
    <Pressable
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        { borderBottomColor: color.divider },
        pressed && { backgroundColor: color.fill },
      ]}
      testID={testID}
    >
      <ThemedText variant="titleMedium" tone="primary">
        {price}
      </ThemedText>
      <ThemedText variant="bodySmall" tone="muted">
        {detail}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { paddingVertical: space[8], borderBottomWidth: 1, gap: space[2] },
});
