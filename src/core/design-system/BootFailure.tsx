/**
 * What stands in for the app when it cannot start: what happened, what to do about it, and one
 * short line of the error to report. The whole error is not shown — a failed migration carries its
 * SQL in the message.
 */

import { StyleSheet, View } from 'react-native';

import { ThemedText } from './ThemedText';
import { layout, space } from './tokens';
import { useTheme } from './useTheme';

const DETAIL_MAX = 120;

export interface BootFailureProps {
  title: string;
  /** What the person can do. */
  message: string;
  /** The raw error; only its first line is drawn, cut at 120 characters. */
  error: string;
}

export function BootFailure({ title, message, error }: BootFailureProps) {
  const { color } = useTheme();
  const line = error.trim().split(/\r?\n/)[0] ?? '';
  const detail = line.length > DETAIL_MAX ? `${line.slice(0, DETAIL_MAX - 1)}…` : line;
  return (
    <View style={[styles.root, { backgroundColor: color.background }]}>
      <ThemedText variant="displaySmall" tone="primary">
        {title}
      </ThemedText>
      <ThemedText variant="bodyMessage" tone="strong">
        {message}
      </ThemedText>
      {detail === '' ? null : (
        <ThemedText variant="bodySmall" tone="muted" testID="boot-failure-detail">
          {detail}
        </ThemedText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: layout.screenGutter,
    gap: space[8],
  },
});
