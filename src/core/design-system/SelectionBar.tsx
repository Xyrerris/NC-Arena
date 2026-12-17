/**
 * The bar docked under a list while something is selected: what the selection is, the one filled
 * action, and a quiet way to drop it. From 1.5× only the title stays above the actions, so the list
 * keeps the screen; the screen's other lines belong in the sheet the action opens (CHECKPOINT_6,
 * purchase bar, option B).
 */

import type { ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { STACK_FONT_SCALE } from './fontScaleRules';
import { ThemedButton } from './ThemedButton';
import { ThemedText } from './ThemedText';
import { layout, space } from './tokens';
import { useTheme } from './useTheme';

export interface SelectionBarAction {
  label: string;
  accessibilityLabel: string;
  onPress: () => void;
  testID?: string;
}

export interface SelectionBarProps {
  /** What is selected, in one line. Announced when it changes. */
  title: string;
  /** The lines under the title, below 1.5× only. */
  children?: ReactNode;
  confirm: SelectionBarAction;
  clear: SelectionBarAction;
  testID?: string;
}

export function SelectionBar({ title, children, confirm, clear, testID }: SelectionBarProps) {
  const { color } = useTheme();
  const { fontScale } = useWindowDimensions();
  return (
    <View
      style={[styles.root, { backgroundColor: color.raised, borderTopColor: color.divider }]}
      testID={testID}
    >
      <ThemedText
        variant="titleMedium"
        tone="primary"
        accessibilityLiveRegion="polite"
        testID={testID === undefined ? undefined : `${testID}-title`}
      >
        {title}
      </ThemedText>
      {fontScale >= STACK_FONT_SCALE ? null : children}
      <View style={styles.actions}>
        <View style={styles.confirm}>
          <ThemedButton {...confirm} />
        </View>
        <ThemedButton {...clear} variant="quiet" />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    paddingHorizontal: layout.screenGutter,
    paddingTop: space[10],
    paddingBottom: space[6],
    gap: space[4],
    borderTopWidth: 1,
  },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[8] },
  confirm: { flexGrow: 1 },
});
