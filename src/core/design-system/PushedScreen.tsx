/**
 * The frame of a screen pushed over the sections, which has no bottom bar: the scheme's
 * background, the top and side insets, and a scroll whose end clears the navigation bar.
 * It took over the old scaffold's place (removed) as the screens moved.
 */

import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppBar, type AppBarProps } from './AppBar';
import { KeyboardInset } from './KeyboardInset';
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

/**
 * No side padding: rows and tabs run edge to edge, and pad themselves. A tap on a control while
 * the keyboard is up reaches the control instead of only closing the keyboard.
 */
export function PushedScroll({
  children,
  pinned = false,
  testID,
}: {
  children: ReactNode;
  /** A `PinnedBar` follows, and the navigation bar's inset is its to clear. */
  pinned?: boolean;
  testID?: string;
}) {
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      contentContainerStyle={{ paddingBottom: pinned ? space[16] : space[40] + insets.bottom }}
      keyboardShouldPersistTaps="handled"
      style={styles.root}
      testID={testID}
    >
      {children}
    </ScrollView>
  );
}

/** A browse page pushed over a section: back and its title in the bar, the rest scrolling. */
export function PushedPage({
  title,
  back,
  children,
  testID,
}: {
  title: string;
  back: NonNullable<AppBarProps['back']>;
  children: ReactNode;
  testID?: string;
}) {
  return (
    <PushedScreen>
      <AppBar title={title} back={back} />
      {/* These pages have fields; the app is edge to edge, so it makes room for the keyboard. */}
      <KeyboardInset>
        <PushedScroll testID={testID}>{children}</PushedScroll>
      </KeyboardInset>
    </PushedScreen>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
