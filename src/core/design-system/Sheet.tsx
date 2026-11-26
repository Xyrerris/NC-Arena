/**
 * The modal bottom sheet. The header and the footer stay put and only the body scrolls, so the
 * one filled action of a sheet is always on screen (CHECKPOINT_7, Q2). A sheet with a footer has
 * its dismissing action in that footer and therefore no header Close; the props make that so.
 * No drag handle: the approved mockup has none, and a handle that cannot be dragged misleads.
 */

import { useContext, type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';

import { SHEET_TITLE_MAX_SCALE, STACK_FONT_SCALE } from './fontScaleRules';
import { ThemedButton } from './ThemedButton';
import { ThemedText } from './ThemedText';
import { layout, radius, space } from './tokens';
import { useTheme } from './useTheme';

type SheetEnding =
  | { footer: ReactNode; close?: never }
  | { footer?: never; close: { label: string; accessibilityLabel?: string; testID?: string } };

export type SheetProps = SheetEnding & {
  title: string;
  /** The scrim, the system back gesture and the header Close. */
  onClose: () => void;
  children: ReactNode;
  testID?: string;
};

export function Sheet({ title, onClose, close, footer, children, testID }: SheetProps) {
  const { color } = useTheme();
  const { fontScale } = useWindowDimensions();
  const still = useReducedMotion();
  const bottomInset = useContext(SafeAreaInsetsContext)?.bottom ?? 0;
  const endPadding = { paddingBottom: space[22] + bottomInset };
  const ruled = fontScale >= STACK_FONT_SCALE;

  return (
    <Modal visible transparent animationType={still ? 'none' : 'fade'} onRequestClose={onClose}>
      <View style={[styles.overlay, { backgroundColor: color.scrim }]}>
        <Pressable
          accessible={false}
          importantForAccessibility="no"
          onPress={onClose}
          style={styles.dismiss}
          testID={testID === undefined ? undefined : `${testID}-scrim`}
        />
        <View
          accessibilityViewIsModal
          style={[styles.sheet, { backgroundColor: color.raised, borderTopColor: color.divider }]}
          testID={testID}
        >
          <View style={styles.header}>
            <ThemedText
              variant="sheetTitle"
              tone="primary"
              accessibilityRole="header"
              maxFontSizeMultiplier={SHEET_TITLE_MAX_SCALE}
              style={styles.title}
            >
              {title}
            </ThemedText>
            {close === undefined ? null : (
              <ThemedButton {...close} variant="quiet" onPress={onClose} />
            )}
          </View>
          <ScrollView
            contentContainerStyle={[styles.body, footer === undefined && endPadding]}
            keyboardShouldPersistTaps="handled"
            style={styles.scroll}
          >
            {children}
          </ScrollView>
          {footer === undefined ? null : (
            <View
              style={[
                styles.footer,
                endPadding,
                ruled ? styles.footerRuled : styles.footerHugging,
                ruled && { borderTopColor: color.divider },
              ]}
              testID={testID === undefined ? undefined : `${testID}-footer`}
            >
              {footer}
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end' },
  dismiss: { flex: 1 },
  sheet: {
    maxHeight: '90%',
    borderTopWidth: 1,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
  },
  header: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[8],
    minHeight: space[56],
    paddingHorizontal: layout.screenGutter,
    paddingTop: space[8],
  },
  title: { flexShrink: 1 },
  scroll: { flexGrow: 0, flexShrink: 1 },
  body: { paddingHorizontal: layout.screenGutter, paddingTop: space[6], gap: space[10] },
  footer: { paddingHorizontal: layout.screenGutter, paddingTop: space[10], gap: space[8] },
  /** At 1x an action hugs its label; ruled off, it takes the width (CHECKPOINT_7, Q2). */
  footerHugging: { alignItems: 'flex-start' },
  footerRuled: { borderTopWidth: 1 },
});
