/**
 * The redesigned button, used by the new components. It takes over `ArenaButton`'s name when
 * the screens move to it; until then both exist so no old screen changes.
 *
 * `primary` is the one filled action of a screen; `secondary` is outlined; `quiet` and `danger`
 * are text (a destructive action is never a filled red button, CHECKPOINT_5 §4); `text` is the
 * neutral one of a dialog. Paddings are the approved mockup's; `quiet` has none.
 */

import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { Icon } from './Icon';
import type { IconName } from './icons';
import { ThemedText } from './ThemedText';
import { toneColor, type ThemeTone } from './themeTone';
import { layout, radius, space } from './tokens';
import { useTheme } from './useTheme';

export type ThemedButtonVariant = 'primary' | 'secondary' | 'quiet' | 'text' | 'danger';

export interface ThemedButtonProps {
  label: string;
  onPress: () => void;
  variant?: ThemedButtonVariant;
  icon?: IconName;
  disabled?: boolean;
  /** A spinner over the label, which keeps its size. Blocks the press. */
  busy?: boolean;
  accessibilityLabel?: string;
  testID?: string;
}

const TONE: Record<ThemedButtonVariant, ThemeTone> = {
  primary: 'onAccent',
  secondary: 'primary',
  quiet: 'accent',
  text: 'primary',
  danger: 'negative',
};

export function ThemedButton({
  label,
  onPress,
  variant = 'primary',
  icon,
  disabled = false,
  busy = false,
  accessibilityLabel,
  testID,
}: ThemedButtonProps) {
  const { color } = useTheme();
  const tone = disabled ? 'disabled' : TONE[variant];
  const inert = disabled || busy;

  return (
    <Pressable
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityRole="button"
      accessibilityState={{ disabled: inert, busy }}
      disabled={inert}
      onPress={onPress}
      style={({ pressed }) => [
        styles.root,
        PADDING[variant],
        variant === 'primary' && {
          backgroundColor: disabled ? color.fill : pressed ? color.accentBright : color.accent,
        },
        variant === 'secondary' && {
          borderWidth: 1,
          borderColor: disabled ? color.disabled : color.border,
        },
        pressed && variant !== 'primary' && { backgroundColor: color.fill },
      ]}
      testID={testID}
    >
      {icon === undefined ? null : (
        <View style={busy && styles.hidden}>
          <Icon name={icon} tone={tone} />
        </View>
      )}
      <ThemedText
        variant="titleSmall"
        tone={tone}
        align="center"
        style={[styles.label, busy && styles.hidden]}
      >
        {label}
      </ThemedText>
      {busy ? <ActivityIndicator color={toneColor(color, tone)} style={styles.spinner} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space[8],
    minHeight: layout.minTouchTarget,
    // A quiet button has no padding, so a short label needs the width given to it.
    minWidth: layout.minTouchTarget,
    paddingVertical: space[8],
    borderRadius: radius.sm,
  },
  /** Wraps, never clips. */
  label: { flexShrink: 1 },
  hidden: { opacity: 0 },
  spinner: { position: 'absolute', alignSelf: 'center' },
});

const PADDING = StyleSheet.create({
  primary: { paddingHorizontal: space[22] },
  secondary: { paddingHorizontal: space[18] },
  quiet: { paddingHorizontal: space[0] },
  text: { paddingHorizontal: space[12] },
  danger: { paddingHorizontal: space[12] },
});
