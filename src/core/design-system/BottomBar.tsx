/**
 * The docked section bar (Checkpoint 4, Option 1): icon and label, no transition, gone while the
 * keyboard is open. It only reports the choice; the route that holds it navigates, and decides
 * which screens have it.
 */

import { useContext } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';

import { TAB_LABEL_MAX_SCALE } from './fontScaleRules';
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
  // The context rather than the hook, which throws without a provider (the Catalogue's tests).
  const insets = useContext(SafeAreaInsetsContext);
  if (keyboardVisible) return null;

  return (
    <View
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="tablist"
      style={[
        styles.root,
        {
          backgroundColor: color.surface,
          borderTopColor: color.divider,
          // The system navigation bar is drawn over the app: the bar's surface runs under it. Held
          // here so the inset goes away with the bar when the keyboard opens.
          paddingBottom: insets?.bottom ?? 0,
          paddingLeft: insets?.left ?? 0,
          paddingRight: insets?.right ?? 0,
        },
      ]}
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
            <ThemedText
              variant="labelSmall"
              tone={on ? 'primary' : 'muted'}
              align="center"
              maxFontSizeMultiplier={TAB_LABEL_MAX_SCALE}
            >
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
