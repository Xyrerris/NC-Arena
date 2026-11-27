/**
 * The frame of a screen pushed over the sections, which has no bottom bar: the scheme's
 * background, the top and side insets, and a scroll whose end clears the navigation bar.
 * It takes over `ScreenScaffold`'s place as those screens move.
 */

import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { space } from './tokens';
import { useTheme } from './useTheme';

export function PushedScreen({ children }: { children: ReactNode }) {
  const { color } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View
      style={[
        styles.root,
        {
          backgroundColor: color.background,
          paddingTop: insets.top,
          paddingLeft: insets.left,
          paddingRight: insets.right,
        },
      ]}
    >
      {children}
    </View>
  );
}

/** No side padding: rows and tabs run edge to edge, and pad themselves. */
export function PushedScroll({ children, testID }: { children: ReactNode; testID?: string }) {
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      contentContainerStyle={{ paddingBottom: space[40] + insets.bottom }}
      testID={testID}
    >
      {children}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
