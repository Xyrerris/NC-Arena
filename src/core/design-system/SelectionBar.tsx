/**
 * The bar docked under a list while something is selected: what the selection is (the screen's
 * lines), the one filled action, and a quiet way to drop it.
 */

import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedButton } from './ThemedButton';
import { layout, space } from './tokens';
import { useTheme } from './useTheme';

export interface SelectionBarAction {
  label: string;
  accessibilityLabel: string;
  onPress: () => void;
  testID?: string;
}

export interface SelectionBarProps {
  children: ReactNode;
  confirm: SelectionBarAction;
  clear: SelectionBarAction;
  testID?: string;
}

export function SelectionBar({ children, confirm, clear, testID }: SelectionBarProps) {
  const { color } = useTheme();
  return (
    <View
      style={[styles.root, { backgroundColor: color.raised, borderTopColor: color.divider }]}
      testID={testID}
    >
      {children}
      <View style={styles.actions}>
        <View style={styles.confirm}>
          <ThemedButton {...confirm} />
        </View>
        <ThemedButton {...clear} variant="quiet" />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    paddingHorizontal: layout.screenGutter,
    paddingTop: space[10],
    paddingBottom: space[6],
    gap: space[4],
    borderTopWidth: 1,
  },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[8] },
  confirm: { flexGrow: 1 },
});
