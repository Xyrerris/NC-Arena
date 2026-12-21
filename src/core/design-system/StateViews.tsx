/**
 * What a screen shows instead of its content: nothing here, something failed, or still reading.
 * "Could not reach the server" and "nothing here" are different components on purpose.
 */

import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Icon } from './Icon';
import type { IconName } from './icons';
import { ThemedButton } from './ThemedButton';
import { ThemedText } from './ThemedText';
import type { ThemeTone } from './themeTone';
import { layout, radius, space } from './tokens';
import { useTheme } from './useTheme';

const GLYPH_SIZE = 48;
const GLYPH_STROKE = 1.5;

export interface StateAction {
  label: string;
  onPress: () => void;
  icon?: IconName;
  accessibilityLabel?: string;
  testID?: string;
}

export interface EmptyStateProps {
  /** Left out where the words are enough: a view whose filters leave nothing. */
  icon?: IconName;
  title: string;
  message: string;
  /** Outlined unless it is the screen's one filled action ("New player" on an empty roster). */
  action?: StateAction & { primary?: boolean };
  /** Set where something else already scrolls it: a list's empty slot. */
  inline?: boolean;
  testID?: string;
}

export function EmptyState({ action, ...rest }: EmptyStateProps) {
  let button: ReactNode = null;
  if (action !== undefined) {
    const { primary = false, ...props } = action;
    button = <ThemedButton {...props} variant={primary ? 'primary' : 'secondary'} />;
  }
  return <StateLayout {...rest} glyphTone="muted" messageTone="body" action={button} />;
}

export interface ErrorStateProps {
  title: string;
  message: string;
  /** Left out where trying again cannot help. */
  retry?: StateAction;
  /** As on `EmptyState`: set where something else already scrolls it. */
  inline?: boolean;
  testID?: string;
}

export function ErrorState({ retry, ...rest }: ErrorStateProps) {
  return (
    <StateLayout
      {...rest}
      icon="alert"
      glyphTone="negative"
      messageTone="negative"
      live
      action={retry === undefined ? null : <ThemedButton {...retry} variant="secondary" />}
    />
  );
}

function StateLayout({
  icon,
  glyphTone,
  title,
  message,
  messageTone,
  action,
  live = false,
  inline = false,
  testID,
}: {
  icon?: IconName;
  glyphTone: ThemeTone;
  title: string;
  message: string;
  messageTone: ThemeTone;
  action: ReactNode;
  live?: boolean;
  inline?: boolean;
  testID?: string;
}) {
  const pieces = (
    <>
      {icon === undefined ? null : (
        <Icon name={icon} tone={glyphTone} size={GLYPH_SIZE} strokeWidth={GLYPH_STROKE} />
      )}
      <ThemedText variant="titleMedium" tone="primary" align="center" accessibilityRole="header">
        {title}
      </ThemedText>
      <ThemedText
        variant="bodyMessage"
        tone={messageTone}
        align="center"
        accessibilityLiveRegion={live ? 'polite' : 'none'}
      >
        {message}
      </ThemedText>
      {action}
    </>
  );
  if (inline) {
    return (
      <View style={styles.state} testID={testID}>
        {pieces}
      </View>
    );
  }
  return (
    // Scrolls, because at 200 % the four pieces can be taller than what is left of the screen.
    <ScrollView contentContainerStyle={styles.state} testID={testID}>
      {pieces}
    </ScrollView>
  );
}

export interface LoadingStateProps {
  /** What is being read, as a screen reader says it. */
  accessibilityLabel: string;
  rows?: number;
  testID?: string;
}

/** Skeleton rows. Still on purpose: nothing to turn off for reduced motion. */
export function LoadingState({ accessibilityLabel, rows = 6, testID }: LoadingStateProps) {
  const { color } = useTheme();
  const filled = { backgroundColor: color.fill };
  return (
    <View
      accessible
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="progressbar"
      accessibilityState={{ busy: true }}
      testID={testID}
    >
      {Array.from({ length: rows }, (_, index) => (
        <View
          key={index}
          style={[styles.row, { borderBottomColor: color.divider }]}
          testID={testID === undefined ? undefined : `${testID}-row`}
        >
          <View style={[styles.bar, styles.lead, filled]} />
          <View style={styles.lines}>
            <View style={[styles.bar, styles.long, filled]} />
            <View style={[styles.bar, styles.short, filled]} />
          </View>
          <View style={[styles.bar, styles.trail, filled]} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  state: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space[12],
    paddingHorizontal: layout.screenGutter,
    paddingVertical: space[28],
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[10],
    minHeight: space[56],
    paddingVertical: layout.rowGap,
    paddingHorizontal: layout.screenGutter,
    borderBottomWidth: 1,
  },
  bar: { height: space[14], borderRadius: radius.sm },
  lead: { width: space[28], height: space[20] },
  lines: { flex: 1, gap: space[6] },
  long: { width: '60%' },
  short: { width: '40%', height: space[10] },
  trail: { width: space[40] },
});
