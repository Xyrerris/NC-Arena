/**
 * One line about what just happened, with at most one action, gone after four seconds. It draws
 * itself where it is put; the screen places it above the bottom bar.
 */

import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';

import { Icon } from './Icon';
import { ThemedButton } from './ThemedButton';
import { ThemedText } from './ThemedText';
import { radius, space } from './tokens';
import { useTheme } from './useTheme';

export const TOAST_DURATION_MS = 4000;

export interface ToastProps {
  message: string;
  /** A check or an alert glyph: the outcome is never colour alone. */
  kind?: 'success' | 'error';
  action?: { label: string; onPress: () => void };
  onDismiss: () => void;
  testID?: string;
}

export function Toast({ message, kind = 'success', action, onDismiss, testID }: ToastProps) {
  const { color } = useTheme();

  // Held in a ref so that a parent re-rendering with a new callback does not restart the clock.
  const dismiss = useRef(onDismiss);
  useEffect(() => {
    dismiss.current = onDismiss;
  }, [onDismiss]);
  useEffect(() => {
    const timer = setTimeout(() => dismiss.current(), TOAST_DURATION_MS);
    return () => clearTimeout(timer);
  }, [message]);

  return (
    <View
      accessibilityLiveRegion="polite"
      style={[styles.root, { backgroundColor: color.raised, borderColor: color.divider }]}
      testID={testID}
    >
      <Icon
        name={kind === 'success' ? 'check' : 'alert'}
        tone={kind === 'success' ? 'success' : 'negative'}
      />
      <ThemedText variant="bodyMedium" tone="primary" style={styles.message}>
        {message}
      </ThemedText>
      {action === undefined ? null : <ThemedButton {...action} variant="quiet" />}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    // With `wrap`, Android packs the line at the top of the minimum height without this.
    alignContent: 'center',
    gap: space[10],
    minHeight: space[56],
    margin: space[12],
    paddingHorizontal: space[14],
    paddingVertical: space[8],
    borderWidth: 1,
    borderRadius: radius.md,
  },
  message: { flex: 1 },
});
