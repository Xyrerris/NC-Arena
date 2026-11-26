/** An icon-only control: a 48 dp target, and a label it cannot be built without. */

import { Pressable, StyleSheet } from 'react-native';

import { Icon } from './Icon';
import type { IconName } from './icons';
import type { ThemeTone } from './themeTone';
import { layout, radius } from './tokens';
import { useTheme } from './useTheme';

export interface IconButtonProps {
  icon: IconName;
  accessibilityLabel: string;
  onPress: () => void;
  variant?: 'plain' | 'tonal';
  tone?: ThemeTone;
  disabled?: boolean;
  testID?: string;
}

export function IconButton({
  icon,
  accessibilityLabel,
  onPress,
  variant = 'plain',
  tone = 'primary',
  disabled = false,
  testID,
}: IconButtonProps) {
  const { color } = useTheme();
  return (
    <Pressable
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.root,
        (pressed || variant === 'tonal') && { backgroundColor: color.fill },
      ]}
      testID={testID}
    >
      <Icon name={icon} tone={disabled ? 'disabled' : tone} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: {
    width: layout.minTouchTarget,
    height: layout.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
  },
});
