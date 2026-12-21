/**
 * A row that opens a page: what the page is, one line of where it stands, and a chevron. The
 * chevron stays beside the text at every size — it says "this opens", and under the text it would
 * read as a fact about the row.
 */

import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icon } from './Icon';
import { ThemedText } from './ThemedText';
import { layout, space } from './tokens';
import { useTheme } from './useTheme';

export interface NavRowProps {
  title: string;
  /** Left out while it is still being read: saying nothing beats saying "none". */
  summary?: string;
  /** Something here needs attention: an alert icon and the negative tone, not colour alone. */
  alert?: boolean;
  onPress: () => void;
  testID?: string;
}

function NavRowBase({ title, summary, alert = false, onPress, testID }: NavRowProps) {
  const { color } = useTheme();
  return (
    <Pressable
      accessibilityLabel={summary === undefined ? title : `${title}. ${summary}`}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.root,
        { borderBottomColor: color.divider },
        pressed && { backgroundColor: color.fill },
      ]}
      testID={testID}
    >
      <View style={styles.text}>
        <ThemedText variant="titleMedium" tone="primary">
          {title}
        </ThemedText>
        {summary === undefined ? null : (
          <View style={styles.summary}>
            {alert ? <Icon name="alert" tone="negative" size={space[16]} /> : null}
            <ThemedText
              variant="bodySmall"
              tone={alert ? 'negative' : 'muted'}
              style={styles.summaryText}
            >
              {summary}
            </ThemedText>
          </View>
        )}
      </View>
      <Icon name="chevron" tone="muted" />
    </Pressable>
  );
}

export const NavRow = memo(NavRowBase);

const styles = StyleSheet.create({
  root: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[10],
    minHeight: space[56],
    paddingVertical: layout.rowGap,
    paddingHorizontal: layout.screenGutter,
    borderBottomWidth: 1,
  },
  text: { flex: 1, gap: space[2] },
  summary: { flexDirection: 'row', alignItems: 'flex-start', gap: space[6] },
  summaryText: { flexShrink: 1 },
});
