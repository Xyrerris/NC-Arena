/** A centred question with two answers. A destructive answer is red text, never a red button. */

import { Modal, ScrollView, StyleSheet, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { ThemedButton } from './ThemedButton';
import { ThemedText } from './ThemedText';
import { layout, radius, space } from './tokens';
import { useTheme } from './useTheme';

export interface DialogAction {
  label: string;
  onPress: () => void;
  testID?: string;
}

export interface DialogProps {
  title: string;
  message: string;
  /** Also what the system back gesture does. */
  cancel: DialogAction;
  confirm: DialogAction & { destructive?: boolean };
  testID?: string;
}

export function Dialog({ title, message, cancel, confirm, testID }: DialogProps) {
  const { color } = useTheme();
  const still = useReducedMotion();
  const { destructive = false, ...confirmAction } = confirm;

  return (
    <Modal
      visible
      transparent
      animationType={still ? 'none' : 'fade'}
      onRequestClose={cancel.onPress}
    >
      <View style={[styles.overlay, { backgroundColor: color.scrim }]}>
        <View
          accessibilityViewIsModal
          style={[styles.card, { backgroundColor: color.raised, borderColor: color.divider }]}
          testID={testID}
        >
          <ScrollView contentContainerStyle={styles.content}>
            <ThemedText variant="titleMedium" tone="primary" accessibilityRole="header">
              {title}
            </ThemedText>
            <ThemedText variant="bodyMessage">{message}</ThemedText>
            <View style={styles.actions}>
              <ThemedButton {...cancel} variant="text" />
              <ThemedButton {...confirmAction} variant={destructive ? 'danger' : 'quiet'} />
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: layout.screenGutter,
  },
  card: {
    width: '100%',
    maxWidth: 560,
    maxHeight: '90%',
    borderWidth: 1,
    borderRadius: radius.lg,
  },
  content: { padding: space[20], gap: space[10] },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    columnGap: space[8],
    rowGap: space[4],
    marginTop: space[6],
  },
});
