/**
 * Makes room for the software keyboard under a screen's body, so a pinned bar and the focused
 * field are above it. The app is edge to edge, which is the case on every Android the dev client
 * runs on (SDK 57, Android 15 and up): `adjustResize` no longer shrinks the window, the keyboard
 * is drawn over it, and the app has to take the inset itself. `padding` does that on both
 * platforms; it measures the overlap, so a window that did shrink would add nothing.
 */

import type { ReactNode } from 'react';
import { KeyboardAvoidingView, StyleSheet } from 'react-native';

export const KEYBOARD_INSET_BEHAVIOR = 'padding';

export function KeyboardInset({ children }: { children: ReactNode }) {
  return (
    <KeyboardAvoidingView behavior={KEYBOARD_INSET_BEHAVIOR} style={styles.root}>
      {children}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
