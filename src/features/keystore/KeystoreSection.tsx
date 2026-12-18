/**
 * The body of `/you/wallet`: what is not settled, the purchase mode and limits, and the Nine
 * Chronicles keystore the person imports and checks a passphrase against (ADR-0044, "Next:
 * buying", step B). Nothing here buys.
 *
 * The keystore is always offered, avatar or not: an opened keystore is a proof even when there is
 * no avatar to compare it with, and the result says when that comparison could not be made.
 * Unsettled purchases come first, then the mode with the limits under it, then the keystore.
 */

import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  PageSection,
  Sheet,
  SheetActions,
  StatusLine,
  ThemedButton,
  ThemedField,
  ThemedText,
  space,
} from '@/core/design-system';

import {
  BATCH_LIMIT_HINT,
  BATCH_LIMIT_LABEL,
  CLAIMED_DIFFERS_NOTE,
  IMPORT_BUTTON,
  IMPORT_HINT,
  IMPORT_LABEL,
  LIMIT_HINT,
  LIMIT_LABEL,
  BATCH_LIMIT_REMOVE_A11Y,
  BATCH_LIMIT_SAVE_A11Y,
  LIMIT_REMOVE,
  LIMIT_REMOVE_A11Y,
  LIMIT_SAVE_A11Y,
  LIMIT_SAVE,
  MODE_CANCEL,
  MODE_CONFIRM_ON,
  MODE_NOTE,
  MODE_OFF_LINE,
  MODE_ON_LINE,
  MODE_SHEET_TITLE,
  MODE_TURN_OFF,
  MODE_TURN_ON,
  MODE_WARNING,
  limitLine,
  PASSPHRASE_HINT,
  PASSPHRASE_LABEL,
  PROVING_NOTE,
  PURCHASES_TITLE,
  REMOVE_BUTTON,
  REMOVE_NOTE,
  SAVED_NOTE,
  SECTION_HINT,
  SECTION_TITLE,
  TEST_BUTTON,
  UNSETTLED_CLEAR,
  UNSETTLED_CLEAR_A11Y,
  UNSETTLED_HINT,
  UNSETTLED_TITLE,
  WRONG_NOTE,
  batchLimitLine,
  describeOpened,
  storedLine,
  unsettledLine,
} from './keystoreUiState';
import { useKeystore } from './useKeystore';
import { usePurchaseLimit } from './usePurchaseLimit';
import { usePurchaseRecord } from './usePurchaseRecord';

export interface KeystoreSectionProps {
  /** Whether this build can send. Defaults to the build's own switch; a test passes it. */
  liveBuilt?: boolean;
}

export function KeystoreSection({ liveBuilt }: KeystoreSectionProps = {}) {
  const keystore = useKeystore();
  const purchase = usePurchaseLimit(liveBuilt);
  const record = usePurchaseRecord();
  const [confirmingMode, setConfirmingMode] = useState(false);
  const [limitText, setLimitText] = useState('');
  const [batchText, setBatchText] = useState('');
  const [text, setText] = useState('');
  const [passphrase, setPassphrase] = useState('');
  const [justSaved, setJustSaved] = useState(false);

  const save = (): void => {
    if (keystore.onImport(text)) {
      // The pasted text is on the device now, and no longer needs to sit in a text box.
      setText('');
      setJustSaved(true);
    }
  };
  const test = (): void => {
    const typed = passphrase;
    // Gone from the field the moment it is used: a passphrase is not left on screen.
    setPassphrase('');
    setJustSaved(false);
    keystore.onProve(typed);
  };
  const remove = (): void => {
    setPassphrase('');
    setJustSaved(false);
    keystore.onRemove();
  };

  const { proof } = keystore;
  const unsettled = record !== null && record.unsettled.length > 0;
  return (
    <View testID="keystore">
      {record === null || record.unsettled.length === 0 ? null : (
        <PageSection
          first
          alert
          label={UNSETTLED_TITLE}
          caption={UNSETTLED_HINT}
          testID="unsettled"
        >
          {record.unsettled.map((entry) => (
            <View key={entry.id} style={styles.group}>
              <ThemedText variant="bodyMedium" tone="body" testID={`unsettled-${entry.id}`}>
                {unsettledLine(entry)}
              </ThemedText>
              <View style={styles.row}>
                <ThemedButton
                  label={UNSETTLED_CLEAR}
                  accessibilityLabel={UNSETTLED_CLEAR_A11Y(String(entry.itemId))}
                  variant="secondary"
                  onPress={() => record.onClear(entry.id)}
                  testID={`unsettled-clear-${entry.id}`}
                />
              </View>
            </View>
          ))}
        </PageSection>
      )}

      {purchase === null ? null : (
        <PageSection first={!unsettled} label={PURCHASES_TITLE} testID="purchase-limit">
          {!purchase.liveBuilt ? (
            <ThemedText variant="bodySmall" tone="muted" testID="purchase-mode">
              {MODE_NOTE}
            </ThemedText>
          ) : (
            <View style={styles.group} testID="purchase-mode-block">
              {purchase.mode === 'live' ? (
                <StatusLine kind="negative" large testID="purchase-mode">
                  {MODE_ON_LINE}
                </StatusLine>
              ) : (
                <ThemedText variant="bodyMedium" tone="body" testID="purchase-mode">
                  {MODE_OFF_LINE}
                </ThemedText>
              )}
              {purchase.mode === 'live' ? (
                <View style={styles.row}>
                  <ThemedButton
                    label={MODE_TURN_OFF}
                    variant="secondary"
                    onPress={() => purchase.onMode('dry-run')}
                    testID="purchase-mode-off"
                  />
                </View>
              ) : (
                <View style={styles.row}>
                  <ThemedButton
                    label={MODE_TURN_ON}
                    variant="secondary"
                    onPress={() => setConfirmingMode(true)}
                    testID="purchase-mode-on"
                  />
                </View>
              )}
              {confirmingMode && purchase.mode !== 'live' ? (
                // It arms paying, it does not pay: "Yes" is red text, not the filled action. The only
                // way to `onMode('live')` is that button.
                <Sheet
                  title={MODE_SHEET_TITLE}
                  onClose={() => setConfirmingMode(false)}
                  testID="purchase-mode-sheet"
                  footer={
                    <SheetActions
                      primary={
                        <ThemedButton
                          label={MODE_CONFIRM_ON}
                          variant="danger"
                          onPress={() => {
                            setConfirmingMode(false);
                            purchase.onMode('live');
                          }}
                          testID="purchase-mode-yes"
                        />
                      }
                      way={
                        <ThemedButton
                          label={MODE_CANCEL}
                          variant="quiet"
                          onPress={() => setConfirmingMode(false)}
                          testID="purchase-mode-cancel"
                        />
                      }
                    />
                  }
                >
                  <View testID="purchase-mode-confirm">
                    <StatusLine kind="negative">{MODE_WARNING}</StatusLine>
                  </View>
                </Sheet>
              ) : null}
            </View>
          )}

          <View style={[styles.group, styles.limits]}>
            <ThemedText variant="bodyMedium" tone="body" testID="purchase-limit-line">
              {limitLine(purchase.limit)}
            </ThemedText>
            <ThemedField
              label={LIMIT_LABEL}
              value={limitText}
              onChangeText={setLimitText}
              error={purchase.error}
              hint={LIMIT_HINT}
              keyboardType="decimal-pad"
              numeric
              testID="purchase-limit-input"
            />
            <View style={styles.row}>
              <ThemedButton
                label={LIMIT_SAVE}
                accessibilityLabel={LIMIT_SAVE_A11Y}
                variant="secondary"
                onPress={() => {
                  if (purchase.onSave(limitText)) setLimitText('');
                }}
                testID="purchase-limit-save"
              />
              {purchase.limit === null ? null : (
                <ThemedButton
                  label={LIMIT_REMOVE}
                  accessibilityLabel={LIMIT_REMOVE_A11Y}
                  variant="quiet"
                  onPress={purchase.onRemove}
                  testID="purchase-limit-remove"
                />
              )}
            </View>
          </View>

          <View style={styles.group}>
            <ThemedText variant="bodyMedium" tone="body" testID="batch-limit-line">
              {batchLimitLine(purchase.batchLimit)}
            </ThemedText>
            <ThemedField
              label={BATCH_LIMIT_LABEL}
              value={batchText}
              onChangeText={setBatchText}
              error={purchase.batchError}
              hint={BATCH_LIMIT_HINT}
              keyboardType="decimal-pad"
              numeric
              testID="batch-limit-input"
            />
            <View style={styles.row}>
              <ThemedButton
                label={LIMIT_SAVE}
                accessibilityLabel={BATCH_LIMIT_SAVE_A11Y}
                variant="secondary"
                onPress={() => {
                  if (purchase.onSaveBatch(batchText)) setBatchText('');
                }}
                testID="batch-limit-save"
              />
              {purchase.batchLimit === null ? null : (
                <ThemedButton
                  label={LIMIT_REMOVE}
                  accessibilityLabel={BATCH_LIMIT_REMOVE_A11Y}
                  variant="quiet"
                  onPress={purchase.onRemoveBatch}
                  testID="batch-limit-remove"
                />
              )}
            </View>
          </View>
        </PageSection>
      )}

      <PageSection
        first={!unsettled && purchase === null}
        label={SECTION_TITLE}
        caption={SECTION_HINT}
      >
        {keystore.stored === null ? (
          <>
            <ThemedField
              label={IMPORT_LABEL}
              value={text}
              onChangeText={setText}
              error={keystore.importError}
              hint={IMPORT_HINT}
              multiline
              testID="keystore-text"
            />
            <View style={styles.row}>
              <ThemedButton
                label={IMPORT_BUTTON}
                variant="secondary"
                onPress={save}
                testID="keystore-save"
              />
            </View>
            {keystore.removed ? (
              <StatusLine testID="keystore-removed">{REMOVE_NOTE}</StatusLine>
            ) : null}
          </>
        ) : (
          <>
            <ThemedText variant="bodyMedium" tone="strong" testID="keystore-stored">
              {storedLine(keystore.stored.claimedAddress)}
            </ThemedText>
            {justSaved ? (
              <StatusLine kind="accent" testID="keystore-saved">
                {SAVED_NOTE}
              </StatusLine>
            ) : null}

            <ThemedField
              label={PASSPHRASE_LABEL}
              value={passphrase}
              onChangeText={setPassphrase}
              hint={PASSPHRASE_HINT}
              secret
              testID="keystore-passphrase"
            />
            <View style={styles.row}>
              <ThemedButton
                label={TEST_BUTTON}
                variant="secondary"
                busy={proof.kind === 'proving'}
                onPress={test}
                testID="keystore-test"
              />
            </View>

            {proof.kind === 'proving' ? (
              <StatusLine live testID="keystore-proving">
                {PROVING_NOTE}
              </StatusLine>
            ) : null}
            {proof.kind === 'wrong' ? (
              <StatusLine kind="negative" live testID="keystore-wrong">
                {WRONG_NOTE}
              </StatusLine>
            ) : null}
            {proof.kind === 'failed' ? (
              <StatusLine kind="negative" testID="keystore-failed">
                {proof.message}
              </StatusLine>
            ) : null}
            {proof.kind === 'opened' ? (
              <View style={styles.result}>
                <StatusLine
                  kind={proof.comparison.kind === 'differs' ? 'negative' : 'accent'}
                  live
                  testID="keystore-opened"
                >
                  {describeOpened(proof.address, proof.comparison)}
                </StatusLine>
                {proof.claimedDiffers ? (
                  <StatusLine testID="keystore-claimed">{CLAIMED_DIFFERS_NOTE}</StatusLine>
                ) : null}
              </View>
            ) : null}

            <View style={[styles.row, styles.flushDanger]}>
              <ThemedButton
                label={REMOVE_BUTTON}
                variant="danger"
                onPress={remove}
                testID="keystore-remove"
              />
            </View>
          </>
        )}
      </PageSection>
    </View>
  );
}

const styles = StyleSheet.create({
  result: { gap: space[4] },
  group: { gap: space[8] },
  // A hairline's worth of air between the mode and the limits.
  limits: { paddingTop: space[8] },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[8] },
  // A danger button is text with its own side padding: pull its label back to the page's margin.
  flushDanger: { marginLeft: -space[12] },
});
