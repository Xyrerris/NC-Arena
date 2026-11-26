/**
 * The docked section bar (Checkpoint 4, Option 1): icon and label, no transition, gone while the
 * keyboard is open. It only reports the choice; the route that holds it navigates, and decides
 * which screens have it.
 */

import { Pressable, StyleSheet, View } from 'react-native';

import { Icon } from './Icon';
import type { IconName } from './icons';
import { ThemedText } from './ThemedText';
import { radius, space } from './tokens';
import { useKeyboardVisible } from './useKeyboardVisible';
import { useTheme } from './useTheme';

export interface BottomBarItem<TKey extends string> {
  key: TKey;
  label: string;
  icon: IconName;
}

export interface BottomBarProps<TKey extends string> {
  items: readonly BottomBarItem<TKey>[];
  selected: TKey;
  onSelect: (key: TKey) => void;
  accessibilityLabel: string;
  testID?: string;
}

export function BottomBar<TKey extends string>({
  items,
  selected,
  onSelect,
  accessibilityLabel,
  testID,
}: BottomBarProps<TKey>) {
  const { color } = useTheme();
  const keyboardVisible = useKeyboardVisible();
  if (keyboardVisible) return null;

  return (
    <View
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="tablist"
      style={[styles.root, { backgroundColor: color.surface, borderTopColor: color.divider }]}
      testID={testID}
    >
      {items.map((item) => {
        const on = item.key === selected;
        return (
          <Pressable
            accessibilityLabel={item.label}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            key={item.key}
            onPress={() => onSelect(item.key)}
            style={({ pressed }) => [styles.tab, pressed && { backgroundColor: color.fill }]}
          >
            <View style={[styles.pill, on && { backgroundColor: color.accentWash }]}>
              <Icon name={item.icon} tone={on ? 'accent' : 'muted'} />
            </View>
            <ThemedText variant="labelSmall" tone={on ? 'primary' : 'muted'} align="center">
              {item.label}
            </ThemedText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flexDirection: 'row', borderTopWidth: 1 },
  tab: {
    flex: 1,
    minHeight: space[56],
    alignItems: 'center',
    justifyContent: 'center',
    gap: space[2],
    paddingVertical: space[6],
  },
  pill: { paddingHorizontal: space[16], paddingVertical: space[2], borderRadius: radius.pill },
});
