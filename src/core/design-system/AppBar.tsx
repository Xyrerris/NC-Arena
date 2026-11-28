/**
 * The fixed top bar. A root screen has the Cinzel title (and, below `STACK_FONT_SCALE`, the
 * season beside it); a browse sub-page has a back control and a Barlow title (CHECKPOINT_7, Q3).
 * Safe-area insets are the screen scaffold's job.
 */

import type { ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { STACK_FONT_SCALE } from './fontScaleRules';
import { IconButton, type IconButtonProps } from './IconButton';
import { ThemedText } from './ThemedText';
import { layout, space } from './tokens';
import { useTheme } from './useTheme';

export type AppBarAction = Pick<
  IconButtonProps,
  'icon' | 'accessibilityLabel' | 'onPress' | 'tone' | 'testID'
>;

export interface AppBarProps {
  title?: string;
  season?: string;
  seasonTestID?: string;
  back?: { accessibilityLabel: string; onPress: () => void; testID?: string };
  /** A worded way out at the start of a task screen's bar ("Cancel"), instead of `back`. */
  leading?: ReactNode;
  /** At most two, which is what fits beside a title at 360 dp. */
  actions?: readonly [AppBarAction] | readonly [AppBarAction, AppBarAction];
  /** An action that needs its word, such as "Edit", at the end of the bar. */
  trailing?: ReactNode;
  testID?: string;
}

export function AppBar({
  title,
  season,
  seasonTestID,
  back,
  leading,
  actions,
  trailing,
  testID,
}: AppBarProps) {
  const { color } = useTheme();
  const { fontScale } = useWindowDimensions();
  const showSeason = season !== undefined && fontScale < STACK_FONT_SCALE;

  return (
    <View
      style={[
        styles.root,
        back === undefined && styles.rootTitled,
        // A bar with only controls belongs to the content under it: no line between them.
        title !== undefined && styles.lined,
        { borderBottomColor: color.divider },
      ]}
      testID={testID}
    >
      {back === undefined ? null : <IconButton icon="back" {...back} />}
      {leading}
      <View style={styles.titles}>
        {title === undefined ? null : (
          <ThemedText
            variant={back === undefined ? 'displaySmall' : 'titleMedium'}
            tone="primary"
            accessibilityRole="header"
            style={styles.title}
          >
            {title}
          </ThemedText>
        )}
        {showSeason ? (
          <ThemedText variant="numericSmall" tone="accent" testID={seasonTestID}>
            {season}
          </ThemedText>
        ) : null}
      </View>
      {actions?.map((action) => (
        <IconButton key={action.icon} {...action} />
      ))}
      {trailing === undefined ? null : <View style={styles.trailing}>{trailing}</View>}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: space[56],
    paddingHorizontal: space[4],
  },
  lined: { borderBottomWidth: 1 },
  trailing: { paddingRight: layout.screenGutter - space[4] },
  rootTitled: { paddingLeft: layout.screenGutter },
  titles: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space[12] },
  title: { flexShrink: 1 },
});
