/**
 * The current row's marking (faint wash, accent edge) around more than a row: your own row on
 * the roster together with the action under it. Hairlines close it above and below.
 */

import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { useTheme } from './useTheme';

export function SelectedBlock({ children }: { children: ReactNode }) {
  const { color } = useTheme();
  return (
    <View
      style={[styles.root, { backgroundColor: color.accentWashFaint, borderColor: color.divider }]}
    >
      {children}
      <View style={[styles.edge, { backgroundColor: color.accent }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { borderTopWidth: 1, borderBottomWidth: 1 },
  edge: { position: 'absolute', top: 0, bottom: 0, left: 0, width: 3 },
});
