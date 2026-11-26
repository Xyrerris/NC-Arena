/**
 * The views of one screen, as quiet tabs with a line under the chosen one. A `tablist` of `tab`s,
 * so a screen reader says that picking one deselects the others.
 *
 * It takes over `SegmentedTabs`'s place as the screens move; until then both exist.
 */

import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { STACK_FONT_SCALE } from './fontScaleRules';
import { ThemedText } from './ThemedText';
import { layout } from './tokens';
import { useTheme } from './useTheme';

export interface UnderlineTab<TValue extends string> {
  value: TValue;
  label: string;
}

export interface UnderlineTabsProps<TValue extends string> {
  tabs: readonly UnderlineTab<TValue>[];
  selected: TValue;
  onSelect: (value: TValue) => void;
  accessibilityLabel: string;
  testID?: string;
}

export function UnderlineTabs<TValue extends string>({
  tabs,
  selected,
  onSelect,
  accessibilityLabel,
  testID,
}: UnderlineTabsProps<TValue>) {
  const { color } = useTheme();
  // Equal tabs break a long word on a narrow screen at large scales: there each takes what its
  // label needs and shares what is left.
  const fitted = useWindowDimensions().fontScale >= STACK_FONT_SCALE;
  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={accessibilityLabel}
      style={[styles.root, { borderBottomColor: color.divider }]}
      testID={testID}
    >
      {tabs.map((tab) => {
        const on = tab.value === selected;
        return (
          <Pressable
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            key={tab.value}
            onPress={() => onSelect(tab.value)}
            style={({ pressed }) => [
              styles.tab,
              fitted ? styles.fitted : styles.equal,
              on && { borderBottomColor: color.accent },
              pressed && { backgroundColor: color.fill },
            ]}
          >
            <ThemedText variant="label" tone={on ? 'primary' : 'muted'} align="center">
              {tab.label}
            </ThemedText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flexDirection: 'row', borderBottomWidth: 1 },
  tab: {
    minHeight: layout.minTouchTarget,
    minWidth: layout.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  equal: { flex: 1 },
  fitted: { flexGrow: 1, flexShrink: 1, flexBasis: 'auto' },
});
