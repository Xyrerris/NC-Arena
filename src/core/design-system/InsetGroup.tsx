/** A boxed group for settings-like rows: the only place a "card" survives the redesign. */

import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { radius } from './tokens';
import { useTheme } from './useTheme';

export interface InsetGroupProps {
  children: ReactNode;
  /** Inside a sheet or dialog the group sits one layer up. */
  inSheet?: boolean;
  testID?: string;
}

export function InsetGroup({ children, inSheet = false, testID }: InsetGroupProps) {
  const { color } = useTheme();
  return (
    <View
      style={[
        styles.root,
        { backgroundColor: inSheet ? color.raised : color.surface, borderColor: color.divider },
      ]}
      testID={testID}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { borderWidth: 1, borderRadius: radius.md, overflow: 'hidden' },
});
