/**
 * The sheet of the two things the Runes section can spend on (ADR-0056, ADR-0057): what is asked, then
 * the passphrase. As for a purchase, the default is a dry run that sends nothing; in live mode the
 * first button only opens the confirmation, and the passphrase is asked there.
 */

import { useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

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
import {
  CANCEL_LABEL,
  NO_KEYSTORE_NOTE,
  PASSPHRASE_HINT,
  PASSPHRASE_LABEL,
  purchaseStrings,
} from '@/core/purchase';

import { describeSpend, type SpendWords } from './spendState';
import { runesStrings as words } from './strings';
import type { Spend } from './useSpend';

export interface SpendSheetProps {
  /** Before every test id: `enhance`, `stones`. */
  id: string;
  title: string;
  closeA11y: string;
  name: string;
  spend: Spend;
  own: SpendWords;
  /** What is spent, for the warning. */
  cost: string;
  labels: { readonly dry: string; readonly live: string; readonly confirm: string };
  liveNote: string;
  /** Why it cannot be done at all, known before a passphrase is asked. */
  blocked?: string | null;
  /** Why it cannot be done yet, where the answer is in this sheet. */
  notYet?: string | null;
  onClose: () => void;
  /** What is asked. */
  children: ReactNode;
  /** After the outcome. */
  after?: ReactNode;
  /** Last, as it can be long: the passphrase and the outcome must not end up under it. */
  below?: ReactNode;
}

export function SpendSheet({
  id,
  title,
  closeA11y,
  name,
  spend: { state, mode, hasKeystore, run },
  own,
  cost,
  labels,
  liveNote,
  blocked = null,
  notYet = null,
  onClose,
  children,
  after,
  below,
}: SpendSheetProps) {
  const router = useRouter();
  const [passphrase, setPassphrase] = useState('');
  const [confirming, setConfirming] = useState(false);
  const status = describeSpend(state, own);
  const live = mode === 'live';
  const canPress = hasKeystore && status.open && blocked === null && notYet === null;
  const asking = canPress && (!live || confirming);

  const use = (): void => {
    const typed = passphrase;
    setPassphrase('');
    setConfirming(false);
    run(typed);
  };

  return (
    <Sheet
      title={title}
      onClose={onClose}
      close={{
        label: words.spendClose,
        accessibilityLabel: closeA11y,
        testID: `${id}-close`,
      }}
      testID={`${id}-sheet`}
    >
      <View style={styles.block}>
        <ThemedText variant="titleMedium" tone="primary">
          {name}
        </ThemedText>
        {children}

        {notYet === null || !status.open ? null : (
          <StatusLine kind="negative" testID={`${id}-not-yet`}>
            {notYet}
          </StatusLine>
        )}
        {blocked === null || state.kind !== 'idle' ? null : (
          <StatusLine kind="negative" testID={`${id}-blocked`}>
            {blocked}
          </StatusLine>
        )}
        {hasKeystore ? null : (
          <ThemedText variant="bodySmall" tone="muted" testID={`${id}-no-keystore`}>
            {NO_KEYSTORE_NOTE}
          </ThemedText>
        )}
        {hasKeystore && (blocked === null || state.kind !== 'idle') ? null : (
          <View style={styles.row}>
            <ThemedButton
              label={purchaseStrings.openYou}
              variant="secondary"
              onPress={() => {
                onClose();
                router.push('/you/wallet');
              }}
              testID={`${id}-open-you`}
            />
          </View>
        )}

        {live && asking ? (
          <StatusLine kind="negative" testID={`${id}-warning`}>
            {words.spendWarning(cost)}
          </StatusLine>
        ) : null}
        {asking ? (
          <ThemedField
            label={PASSPHRASE_LABEL}
            value={passphrase}
            onChangeText={setPassphrase}
            hint={PASSPHRASE_HINT}
            secret
            testID={`${id}-passphrase`}
          />
        ) : null}
        {!live && asking ? (
          <View style={styles.row}>
            <ThemedButton
              label={labels.dry}
              variant="secondary"
              onPress={use}
              testID={`${id}-try`}
            />
          </View>
        ) : null}

        {status.text === null ? null : (
          <StatusLine kind={status.tone} live testID={`${id}-status`}>
            {status.text}
          </StatusLine>
        )}
        {after}
        {hasKeystore ? (
          <ThemedText variant="bodySmall" tone="muted" testID={`${id}-note`}>
            {live ? liveNote : words.spendDryNote}
          </ThemedText>
        ) : null}
        {below}
      </View>

      {live && canPress ? (
        <SheetFooter>
          <SheetActions
            primary={
              confirming ? (
                <ThemedButton label={labels.confirm} onPress={use} testID={`${id}-confirm`} />
              ) : (
                <ThemedButton
                  label={labels.live}
                  onPress={() => setConfirming(true)}
                  testID={`${id}-real`}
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
                testID={`${id}-cancel`}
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
