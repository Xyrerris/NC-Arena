/**
 * One line of result under a control: neutral, accent for what went right, negative with an icon
 * for what went wrong (a colour alone is never the signal).
 */

import { StyleSheet, View } from 'react-native';

import { Icon } from './Icon';
import { ThemedText } from './ThemedText';
import { space } from './tokens';

export interface StatusLineProps {
  kind?: 'neutral' | 'accent' | 'negative';
  children: string;
  /** Announced when it changes: for a result that arrives after a press. */
  live?: boolean;
  /** Body size instead of small, for a line that states a state of the page. */
  large?: boolean;
  testID?: string;
}

const ICON = 16;

export function StatusLine({
  kind = 'neutral',
  children,
  live = false,
  large = false,
  testID,
}: StatusLineProps) {
  const text = (
    <ThemedText
      variant={large ? 'bodyMedium' : 'bodySmall'}
      tone={kind === 'neutral' ? 'muted' : kind}
      accessibilityLiveRegion={live ? 'polite' : undefined}
      style={styles.text}
      testID={testID}
    >
      {children}
    </ThemedText>
  );
  if (kind !== 'negative') return text;
  return (
    <View style={styles.row}>
      <Icon name="alert" tone="negative" size={ICON} />
      {text}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: space[6] },
  text: { flexShrink: 1 },
});
