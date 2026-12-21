/**
 * A line a screen says about itself: what is being read, what failed, what was left out.
 * The tone rule (N2), for every line a screen says: **negative** (red, with the alert glyph) is what went wrong, what
 * blocks the person, or what cannot be undone (real money, a secret shown once); **warning** (ochre, with the same
 * glyph) is a caveat or a partial result on what is shown, which still stands (`warning` is not validated on `raised`
 * surfaces, CHECKPOINT_5); **accent** (green, `success`) is what went right, once; **muted** is everything else,
 * information and progress included. `info` (blue) is unused: a neutral notice is muted.
 * A failure or a caveat (`warning`) carries an icon as well as its colour, and an action, where there is one, is quiet text
 * beside it (under it, when they do not fit).
 */

import { StyleSheet, View } from 'react-native';

import { Icon } from './Icon';
import { ThemedButton } from './ThemedButton';
import { ThemedText } from './ThemedText';
import type { ThemeTone } from './themeTone';
import { space } from './tokens';

export interface NoticeProps {
  text: string;
  tone?: ThemeTone;
  /** Said by a screen reader when it appears or changes. */
  live?: boolean;
  action?: { label: string; accessibilityLabel?: string; onPress: () => void; testID?: string };
  /** On the text. */
  testID?: string;
}

const ICON = 18;

export function Notice({ text, tone = 'muted', live = false, action, testID }: NoticeProps) {
  return (
    <View style={styles.root}>
      <View style={[styles.words, action !== undefined && styles.beside]}>
        {tone === 'negative' || tone === 'warning' ? (
          <Icon name="alert" tone={tone} size={ICON} />
        ) : null}
        <ThemedText
          variant="bodySmall"
          tone={tone}
          accessibilityLiveRegion={live ? 'polite' : 'none'}
          style={styles.text}
          testID={testID}
        >
          {text}
        </ThemedText>
      </View>
      {action === undefined ? null : <ThemedButton {...action} variant="quiet" />}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: space[8],
    rowGap: space[4],
  },
  words: { flexDirection: 'row', flexGrow: 1, flexShrink: 1, gap: space[8] },
  beside: { flexBasis: '60%' },
  text: { flex: 1 },
});
