/**
 * The modal bottom sheet. The header and the footer stay put and only the body scrolls, so the
 * one filled action of a sheet is always on screen (CHECKPOINT_7, Q2). A sheet with a footer has
 * its dismissing action in that footer and therefore no header Close; the props make that so. A
 * sheet whose action belongs to a part of its body (a purchase card) gives `close` and lets that
 * part pin its footer with `SheetFooter`: Close shows until one is pinned, and goes while it is.
 * No drag handle: the approved mockup has none, and a handle that cannot be dragged misleads.
 */

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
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

/**
 * Where a part of the sheet's body that owns the state of its action puts that action's footer
 * (a purchase card: its buttons depend on what its own check and attempt are doing).
 */
const FooterSlot = createContext<((footer: ReactNode) => void) | null>(null);

/**
 * Pins its children in the footer of the `Sheet` it is inside, for as long as it is mounted, and
 * follows them as they change. While one is pinned the header has no Close: the footer's own
 * dismissing action takes its place (the sheet's rule). Renders nothing itself.
 */
export function SheetFooter({ children }: { children: ReactNode }) {
  const pin = useContext(FooterSlot);
  // Every render: the footer is the body's own state and must not lag behind it.
  useEffect(() => {
    pin?.(children);
  });
  useEffect(() => () => pin?.(null), [pin]);
  return null;
}

/**
 * The footer's pair: the one filled action and its way out as text (Back, Cancel). Side by side and
 * centred at 1×; from 1.5× the filled action takes the whole width and the way out goes under it
 * (CHECKPOINT_7, Q2).
 */
export function SheetActions({
  primary,
  way,
  stretch = true,
}: {
  primary: ReactNode;
  way: ReactNode;
  /** False where the first action is not the filled one (a secondary choice): it keeps its width. */
  stretch?: boolean;
}) {
  const { fontScale } = useWindowDimensions();
  return (
    <View style={styles.actions} testID="sheet-actions">
      {stretch && fontScale >= STACK_FONT_SCALE ? (
        <View style={styles.fullWidth} testID="sheet-actions-primary">
          {primary}
        </View>
      ) : (
        primary
      )}
      {way}
    </View>
  );
}

export function Sheet({ title, onClose, close, footer: given, children, testID }: SheetProps) {
  const { color } = useTheme();
  const { fontScale } = useWindowDimensions();
  const still = useReducedMotion();
  const [slotted, setSlotted] = useState<ReactNode>(null);
  const footer = given ?? slotted;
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
            {close === undefined || footer ? null : (
              <ThemedButton {...close} variant="quiet" onPress={onClose} />
            )}
          </View>
          <ScrollView
            contentContainerStyle={[styles.body, !footer && endPadding]}
            keyboardShouldPersistTaps="handled"
            style={styles.scroll}
          >
            <FooterSlot.Provider value={setSlotted}>{children}</FooterSlot.Provider>
          </ScrollView>
          {!footer ? null : (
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
  actions: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    columnGap: space[16],
    rowGap: space[4],
  },
  fullWidth: { width: '100%' },
});
