/**
 * The one filled action of a form, kept outside the scrolling body so it is always on screen
 * (CHECKPOINT_7, Q2; the sheets' footer follows the same rule). Below `STACK_FONT_SCALE` the
 * action hugs its label; from it the bar is ruled off and the action takes the width.
 */

import type { ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { STACK_FONT_SCALE } from './fontScaleRules';
import { layout, space } from './tokens';
import { useKeyboardHeight } from './useKeyboardVisible';
import { useTheme } from './useTheme';

export function PinnedBar({ children, testID }: { children: ReactNode; testID?: string }) {
  const { color } = useTheme();
  const { fontScale } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  // On a docked keyboard the bar sits on it, and the navigation bar is underneath. A floating
  // one covers no edge, and the navigation bar is still there to clear.
  const covered = useKeyboardHeight() > 0;
  const ruled = fontScale >= STACK_FONT_SCALE;

  return (
    <View
      style={[
        styles.root,
        { paddingBottom: space[12] + (covered ? 0 : insets.bottom) },
        ruled ? styles.ruled : styles.hugging,
        ruled && { borderTopColor: color.divider },
      ]}
      testID={testID}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { paddingHorizontal: layout.screenGutter, paddingTop: space[10], gap: space[8] },
  hugging: { alignItems: 'flex-start' },
  ruled: { borderTopWidth: 1 },
});
