/**
 * A row of a hairline list: optional leading cell (a rank, an icon), title and subtitle, a
 * trailing block of facts. Past `STACK_FONT_SCALE` (sooner on a narrow screen, see `stacksAt`) the
 * trailing block drops under the text, so nothing in it is ever clipped or ellipsised.
 */

import { memo, type ReactNode } from 'react';
import {
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
  type PressableProps,
} from 'react-native';

import { RANK_COLUMN_EMS, stacksAt } from './fontScaleRules';
import { ThemedText } from './ThemedText';
import { layout, space } from './tokens';
import { typeScale } from './typography';
import { useTheme } from './useTheme';

export interface ListRowProps extends Pick<
  PressableProps,
  'accessibilityHint' | 'accessibilityActions' | 'onAccessibilityAction'
> {
  title: string;
  /** A small line over the title, saying what this row is ("Your avatar"). */
  eyebrow?: string;
  titleTestID?: string;
  /** A string is set as caption text; pass a node for anything else (a CP in mono). */
  subtitle?: ReactNode;
  /** The last row of a group: the group's outline already closes it. */
  last?: boolean;
  leading?: ReactNode;
  trailing?: ReactNode;
  onPress?: () => void;
  /** The current row (the viewer's own, the picker's choice): faint wash and an accent edge. */
  selected?: boolean;
  /** Needed where the row is pressable and its title alone is not the whole of it. */
  accessibilityLabel?: string;
  testID?: string;
}

function ListRowBase({
  title,
  eyebrow,
  titleTestID,
  accessibilityHint,
  accessibilityActions,
  onAccessibilityAction,
  subtitle,
  leading,
  trailing,
  onPress,
  selected = false,
  last = false,
  accessibilityLabel,
  testID,
}: ListRowProps) {
  const { color } = useTheme();
  const { fontScale, width } = useWindowDimensions();
  const stacked = stacksAt(fontScale, width);
  const leadingWidth = Math.ceil(RANK_COLUMN_EMS * typeScale.displayRank.fontSize * fontScale);

  const trailingBlock =
    trailing === undefined ? null : (
      <View
        style={stacked ? styles.trailingStacked : styles.trailing}
        testID={testID === undefined ? undefined : `${testID}-trailing`}
      >
        {trailing}
      </View>
    );

  const content = (
    <>
      {selected ? <View style={[styles.edge, { backgroundColor: color.accent }]} /> : null}
      {leading === undefined ? null : (
        <View
          style={[styles.leading, { width: leadingWidth }]}
          testID={testID === undefined ? undefined : `${testID}-leading`}
        >
          {leading}
        </View>
      )}
      <View style={styles.text}>
        {eyebrow === undefined ? null : (
          <ThemedText variant="labelSmall" tone="strong">
            {eyebrow}
          </ThemedText>
        )}
        <ThemedText variant="titleMedium" tone="primary" testID={titleTestID}>
          {title}
        </ThemedText>
        {typeof subtitle === 'string' ? (
          <ThemedText variant="bodySmall" tone="muted">
            {subtitle}
          </ThemedText>
        ) : (
          subtitle
        )}
        {stacked ? trailingBlock : null}
      </View>
      {stacked ? null : trailingBlock}
    </>
  );

  const frame = [
    styles.root,
    { borderBottomColor: color.divider },
    selected && { backgroundColor: color.accentWashFaint },
    last && styles.last,
  ];

  if (onPress === undefined) {
    return (
      <View style={frame} testID={testID}>
        {content}
      </View>
    );
  }

  return (
    <Pressable
      accessibilityActions={accessibilityActions}
      accessibilityHint={accessibilityHint}
      accessibilityLabel={accessibilityLabel}
      onAccessibilityAction={onAccessibilityAction}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [frame, pressed && { backgroundColor: color.fill }]}
      testID={testID}
    >
      {content}
    </Pressable>
  );
}

export const ListRow = memo(ListRowBase);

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
  last: { borderBottomWidth: 0 },
  edge: { position: 'absolute', top: 0, bottom: 0, left: 0, width: 3 },
  leading: { alignItems: 'flex-end' },
  text: { flex: 1, gap: space[2] },
  trailing: { alignItems: 'flex-end', gap: space[4] },
  trailingStacked: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: space[12],
    rowGap: space[4],
    marginTop: space[4],
  },
});
