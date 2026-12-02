/**
 * A section of a settings page: a label, an optional caption, then the controls, set off from the
 * one above by a hairline (the mockup's `msec`). Sections replace the boxed cards of the old
 * blocks; the page's own title says what the page is, the label says what this part is.
 */

import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from './ThemedText';
import { layout, space } from './tokens';
import { useTheme } from './useTheme';

export interface PageSectionProps {
  /** Omitted when the page title already names the section. */
  label?: string;
  /** Draws the label in the negative tone, for something that needs attention. */
  alert?: boolean;
  /** Always visible: it says what the controls will do. */
  caption?: string;
  captionTestID?: string;
  /** No hairline above, for the first section of a page. */
  first?: boolean;
  children?: ReactNode;
  testID?: string;
}

export function PageSection({
  label,
  alert = false,
  caption,
  captionTestID,
  first = false,
  children,
  testID,
}: PageSectionProps) {
  const { color } = useTheme();
  return (
    <View
      style={[styles.root, first ? styles.first : { borderTopColor: color.divider }]}
      testID={testID}
    >
      {label === undefined ? null : (
        <ThemedText variant="label" tone={alert ? 'negative' : 'strong'} accessibilityRole="header">
          {label}
        </ThemedText>
      )}
      {caption === undefined ? null : (
        <ThemedText variant="bodySmall" tone="muted" testID={captionTestID}>
          {caption}
        </ThemedText>
      )}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    paddingHorizontal: layout.screenGutter,
    paddingVertical: space[16],
    gap: space[8],
    borderTopWidth: 1,
  },
  first: { borderTopWidth: 0 },
});
