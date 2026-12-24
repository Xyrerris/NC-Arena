/**
 * The sheet that enhances a rune by one level (ADR-0056): what it costs, what it leaves, and the
 * passphrase. As for a purchase, the default is a dry run that sends nothing; in live mode the first
 * button only opens the confirmation, and the passphrase is asked there.
 */

import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { AvatarRunes } from '@/core/common';
import type { RuneStep } from '@/core/common/runeEnhancement';
import {
  Sheet,
  SheetActions,
  SheetFooter,
  StatusLine,
  ThemedButton,
  ThemedField,
  ThemedText,
  space,
} from '@/core/design-system';
import type { ViewerAvatar } from '@/core/model';
import {
  CANCEL_LABEL,
  NO_KEYSTORE_NOTE,
  PASSPHRASE_HINT,
  PASSPHRASE_LABEL,
  purchaseStrings,
} from '@/core/purchase';

import { costOf, describeEnhance, leftAfter } from './enhanceState';
import { runesStrings as words } from './strings';
import { useEnhance } from './useEnhance';

export interface EnhanceSheetProps {
  avatar: ViewerAvatar;
  name: string;
  step: RuneStep;
  /** What the avatar had when the sheet was opened. */
  held: AvatarRunes;
  /** What the level gives, as the row says it. */
  gain: string | null;
  onClose: () => void;
  onEnhanced: () => void;
}

export function EnhanceSheet({
  avatar,
  name,
  step,
  held,
  gain,
  onClose,
  onEnhanced,
}: EnhanceSheetProps) {
  const router = useRouter();
  const { state, mode, hasKeystore, run } = useEnhance(avatar, step, onEnhanced);
  const [passphrase, setPassphrase] = useState('');
  const [confirming, setConfirming] = useState(false);
  const status = describeEnhance(state, step);
  const live = mode === 'live';
  const cost = costOf(step);
  const canPress = hasKeystore && status.open;
  const asking = canPress && (!live || confirming);

  const use = (): void => {
    const typed = passphrase;
    setPassphrase('');
    setConfirming(false);
    run(typed);
  };

  return (
    <Sheet
      title={words.enhanceTitle}
      onClose={onClose}
      close={{
        label: words.enhanceClose,
        accessibilityLabel: words.enhanceCloseA11y,
        testID: 'enhance-close',
      }}
      testID="enhance-sheet"
    >
      <View style={styles.block}>
        <ThemedText variant="titleMedium" tone="primary">
          {name}
        </ThemedText>
        <ThemedText variant="bodyMedium" tone="strong" testID="enhance-levels">
          {words.enhanceLevels(step.from, step.from + 1)}
        </ThemedText>
        <ThemedText variant="bodyMedium" tone="body" testID="enhance-cost">
          {words.enhanceCost(cost)}
        </ThemedText>
        <ThemedText variant="bodySmall" tone="muted" testID="enhance-left">
          {words.enhanceLeft(leftAfter(step, held))}
        </ThemedText>
        {gain === null ? null : (
          <ThemedText variant="bodySmall" tone="muted">
            {gain}
          </ThemedText>
        )}

        {hasKeystore ? null : (
          <>
            <ThemedText variant="bodySmall" tone="muted" testID="enhance-no-keystore">
              {NO_KEYSTORE_NOTE}
            </ThemedText>
            <View style={styles.row}>
              <ThemedButton
                label={purchaseStrings.openYou}
                variant="secondary"
                onPress={() => {
                  onClose();
                  router.push('/you/wallet');
                }}
                testID="enhance-open-you"
              />
            </View>
          </>
        )}

        {live && asking ? (
          <StatusLine kind="negative" testID="enhance-warning">
            {words.enhanceWarning(cost)}
          </StatusLine>
        ) : null}
        {asking ? (
          <ThemedField
            label={PASSPHRASE_LABEL}
            value={passphrase}
            onChangeText={setPassphrase}
            hint={PASSPHRASE_HINT}
            secret
            testID="enhance-passphrase"
          />
        ) : null}
        {!live && asking ? (
          <View style={styles.row}>
            <ThemedButton
              label={words.enhanceTry}
              variant="secondary"
              onPress={use}
              testID="enhance-try"
            />
          </View>
        ) : null}

        {status.text === null ? null : (
          <StatusLine kind={status.tone} live testID="enhance-status">
            {status.text}
          </StatusLine>
        )}
        {hasKeystore ? (
          <ThemedText variant="bodySmall" tone="muted" testID="enhance-note">
            {live ? words.enhanceLiveNote : words.enhanceDryNote}
          </ThemedText>
        ) : null}
      </View>

      {live && canPress ? (
        <SheetFooter>
          <SheetActions
            primary={
              confirming ? (
                <ThemedButton
                  label={words.enhanceConfirm(step.from + 1)}
                  onPress={use}
                  testID="enhance-confirm"
                />
              ) : (
                <ThemedButton
                  label={words.enhanceReal}
                  onPress={() => setConfirming(true)}
                  testID="enhance-real"
                />
              )
            }
            way={
              <ThemedButton
                label={CANCEL_LABEL}
                variant="quiet"
                onPress={() => {
                  setPassphrase('');
                  if (confirming) setConfirming(false);
                  else onClose();
                }}
                testID="enhance-cancel"
              />
            }
          />
        </SheetFooter>
      ) : null}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  block: { gap: space[8] },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[8] },
});
