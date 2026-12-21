/**
 * A count that steps by one, as a hairline row: its name, minus, the number, plus. A button
 * that cannot act is disabled rather than removed, and each is named for a screen reader.
 */

import { StyleSheet, View } from 'react-native';

import { IconButton } from './IconButton';
import { ThemedText } from './ThemedText';
import { layout, space } from './tokens';
import { useTheme } from './useTheme';

export interface CountStep {
  accessibilityLabel: string;
  onPress: () => void;
  disabled?: boolean;
  testID?: string;
}

export interface CountStepperProps {
  label: string;
  value: number;
  remove: CountStep;
  add: CountStep;
  valueTestID?: string;
}

export function CountStepper({ label, value, remove, add, valueTestID }: CountStepperProps) {
  const { color } = useTheme();
  return (
    <View style={[styles.root, { borderBottomColor: color.divider }]}>
      <ThemedText variant="label" tone="muted" style={styles.label}>
        {label}
      </ThemedText>
      <View style={styles.control}>
        <IconButton icon="minus" {...remove} />
        <ThemedText
          variant="numericMedium"
          tone="primary"
          align="center"
          style={styles.value}
          testID={valueTestID}
        >
          {String(value)}
        </ThemedText>
        <IconButton icon="plus" {...add} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: space[10],
    minHeight: space[56],
    paddingHorizontal: layout.screenGutter,
    borderBottomWidth: 1,
  },
  label: { flexShrink: 1 },
  control: { flexDirection: 'row', alignItems: 'center', gap: space[4] },
  value: { minWidth: space[28] },
});
