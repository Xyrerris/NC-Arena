/**
 * One line of result under a control. The tone rule (N2), for every line a screen says: **negative** (red, with the alert glyph) is what went wrong, what
 * blocks the person, or what cannot be undone (real money, a secret shown once); **warning** (ochre, with the same
 * glyph) is a caveat or a partial result on what is shown, which still stands (`warning` is not validated on `raised`
 * surfaces, CHECKPOINT_5); **accent** (green, `success`) is what went right, once; **muted** is everything else,
 * information and progress included. `info` (blue) is unused: a neutral notice is muted.
 * A colour alone is never the signal: negative and warning carry an icon.
 */

import { StyleSheet, View } from 'react-native';

import { Icon } from './Icon';
import { ThemedText } from './ThemedText';
import { space } from './tokens';

export interface StatusLineProps {
  kind?: 'neutral' | 'accent' | 'warning' | 'negative';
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
  if (kind !== 'negative' && kind !== 'warning') return text;
  return (
    <View style={styles.row}>
      <Icon name="alert" tone={kind} size={ICON} />
      {text}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: space[6] },
  text: { flexShrink: 1 },
});
