/**
 * The selection of offers, bought (ADR-0044, the cart, step 2b): a sheet that lists exactly what
 * will be bought and for how much, takes the passphrase once, and shows each piece's fate as the
 * batch runs.
 *
 * **In the default mode** it is a passphrase field and a button that runs the whole batch as dry
 * runs: every piece checked and signed, nothing sent. **In live mode** — which the person has to have
 * turned on, and which a build without sending cannot reach — pressing the button does not pay: it
 * opens a confirmation that says the total, the number of pieces, that each payment cannot be undone
 * and that the batch stops at the first thing that goes wrong, and asks for the passphrase there.
 * Only its own button, carrying the total, pays.
 *
 * In live mode the paying action is pinned in the sheet's footer with its way out beside it as text
 * (Close, or Cancel in the confirmation); in every other state the header carries Close.
 *
 * The passphrase lives in this component's state for as long as it takes to type and is emptied the
 * moment it is used. While the batch runs, and after it has run, no button offers to run it again.
 */

import { useState, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { checkBatch } from '@/core/common/purchaseBatch';
import { limitRefusal } from '@/core/common/purchasePolicy';
import type { Planet } from '@/core/model';
import {
  Sheet,
  SheetActions,
  STACK_FONT_SCALE,
  StatusLine,
  ThemedButton,
  ThemedField,
  ThemedText,
  space,
  useTheme,
} from '@/core/design-system';

import {
  batchLines,
  describeResult,
  describeStep,
  limitLine,
  totalLine,
  type BatchPlan,
} from './batchState';
import { formatNcg } from './formatNcg';
import {
  CANCEL_LABEL,
  DRY_RUN_NOTE,
  LIVE_NOTE,
  NO_KEYSTORE_NOTE,
  PASSPHRASE_HINT,
  PASSPHRASE_LABEL,
  WORKING_NOTE,
  WRONG_NOTE,
} from './purchaseAttemptState';
import { purchaseStrings as words } from './strings';
import { useBatchPurchase, type BatchRowState } from './useBatchPurchase';

export interface BatchSheetProps {
  planet: Planet;
  plan: BatchPlan;
  onClose: () => void;
  /** A piece was confirmed by the chain: its listing is gone from the market. */
  onBought?: (productId: string) => void;
  /** The selection bar's lines: the bar drops them from 1.5×, and they are said here instead. */
  barLines?: ReactNode;
  /** Leaves for the page where the limits and the keystore are set; closing the sheet is the owner's. */
  onOpenYou?: () => void;
}

type Tone = 'subtle' | 'accent' | 'negative';
const lineKind = (tone: Tone): 'neutral' | 'accent' | 'negative' =>
  tone === 'subtle' ? 'neutral' : tone;

const rowText = (row: BatchRowState | undefined, live: boolean): { text: string; tone: Tone } => {
  switch (row?.kind) {
    case 'working':
      return { text: live ? words.batchRowWorking : words.batchRowWorkingDry, tone: 'accent' };
    case 'done':
      return describeStep(row.outcome);
    case 'not-attempted':
      return { text: words.batchRowNotAttempted, tone: 'subtle' };
    default:
      return { text: words.batchRowWaiting, tone: 'subtle' };
  }
};

export function BatchSheet({
  planet,
  plan,
  onClose,
  onBought,
  barLines,
  onOpenYou,
}: BatchSheetProps) {
  const { color } = useTheme();
  const { fontScale } = useWindowDimensions();
  const batch = useBatchPurchase(planet, plan.items, onBought);
  const [passphrase, setPassphrase] = useState('');
  const [confirming, setConfirming] = useState(false);
  const live = batch.mode === 'live';
  const total = formatNcg(plan.total);
  const { state } = batch;

  const rows = state.kind === 'running' || state.kind === 'finished' ? state.rows : null;
  const busy = state.kind === 'preparing' || state.kind === 'running';
  const canRun = plan.items.length > 0 && !busy && state.kind !== 'finished';
  // The batch limit is known before anything is typed; the balance is read only when it runs.
  const refusal = checkBatch({
    items: plan.items,
    batchLimitNcg: batch.batchLimit,
    balanceNcg: null,
  });
  const overLimit = refusal?.code === 'OVER_BATCH_LIMIT' ? refusal : null;
  // Each piece is also held to the limit per purchase: with none, the first piece stops the batch;
  // a piece over it is skipped. Both are known before anything is typed.
  const noLimit = plan.items.length > 0 && batch.limit === null ? limitRefusal(0, null) : null;
  const blocked = overLimit !== null || refusal?.code === 'NO_BATCH_LIMIT' || noLimit !== null;
  const offered = canRun && batch.hasKeystore && !blocked;
  // Something is missing that You can give: a limit, or the keystore. Over a limit is not that.
  const missing =
    plan.items.length > 0 &&
    (!batch.hasKeystore || noLimit !== null || refusal?.code === 'NO_BATCH_LIMIT');

  const use = (): void => {
    const typed = passphrase;
    setPassphrase('');
    setConfirming(false);
    batch.onRun(typed);
  };
  const passphraseField = (
    <ThemedField
      label={PASSPHRASE_LABEL}
      value={passphrase}
      onChangeText={setPassphrase}
      hint={PASSPHRASE_HINT}
      secret
      testID="batch-passphrase"
    />
  );

  // The one filled action of the sheet, pinned, with its way out beside it. Only in live mode, and
  // only while there is something left to press.
  const pinned =
    !live || !offered ? null : confirming ? (
      <SheetActions
        primary={
          <ThemedButton
            label={words.batchConfirm(total)}
            onPress={use}
            testID="batch-confirm-button"
          />
        }
        way={
          <ThemedButton
            label={CANCEL_LABEL}
            variant="quiet"
            onPress={() => {
              setPassphrase('');
              setConfirming(false);
            }}
            testID="batch-confirm-cancel"
          />
        }
      />
    ) : (
      <SheetActions
        primary={
          <ThemedButton
            label={words.batchBuy(total)}
            accessibilityLabel={words.batchBuyA11y}
            onPress={() => setConfirming(true)}
            testID="batch-buy-button"
          />
        }
        way={
          <ThemedButton
            label={words.batchClose}
            accessibilityLabel={words.batchCloseA11y}
            variant="quiet"
            onPress={onClose}
            testID="batch-close"
          />
        }
      />
    );

  const ending =
    pinned === null
      ? {
          close: {
            label: words.batchClose,
            accessibilityLabel: words.batchCloseA11y,
            testID: 'batch-close',
          },
        }
      : { footer: pinned };

  return (
    <Sheet title={words.batchTitle} onClose={onClose} testID="batch-sheet" {...ending}>
      {plan.items.length === 0 ? (
        <ThemedText variant="bodyMedium" tone="primary" testID="batch-nothing">
          {words.batchNothing}
        </ThemedText>
      ) : (
        <>
          <ThemedText variant="titleMedium" tone="primary" testID="batch-total">
            {totalLine(plan)}
          </ThemedText>
          {fontScale >= STACK_FONT_SCALE ? barLines : null}
          <StatusLine kind={blocked ? 'negative' : 'neutral'} testID="batch-limit">
            {limitLine(batch.batchLimit)}
          </StatusLine>
          {overLimit === null ? null : (
            <StatusLine kind="negative" live testID="batch-over-limit">
              {overLimit.message}
            </StatusLine>
          )}
          {noLimit === null ? null : (
            <StatusLine kind="negative" live testID="batch-no-limit">
              {noLimit.message}
            </StatusLine>
          )}
          <ThemedText variant="bodySmall" tone="muted">
            {words.batchOrder}
          </ThemedText>
          <View>
            {batchLines(plan).map((line, index) => {
              const shown = rowText(rows?.[index], live);
              const piece = plan.items[index];
              const skipped =
                rows === null && piece !== undefined && batch.limit !== null
                  ? limitRefusal(piece.shown.price, batch.limit)
                  : null;
              return (
                <View
                  key={line.key}
                  style={[styles.line, { borderBottomColor: color.divider }]}
                  testID={`batch-line-${line.key}`}
                >
                  <ThemedText variant="bodyMedium" tone="primary">
                    {line.text}
                  </ThemedText>
                  <ThemedText variant="bodySmall" tone="muted">
                    {line.facts}
                  </ThemedText>
                  {skipped === null ? null : (
                    <StatusLine kind="negative" testID={`batch-skip-${line.key}`}>
                      {words.batchSkipped(skipped.message)}
                    </StatusLine>
                  )}
                  {rows === null ? null : (
                    <StatusLine kind={lineKind(shown.tone)} live testID={`batch-row-${line.key}`}>
                      {shown.text}
                    </StatusLine>
                  )}
                </View>
              );
            })}
          </View>
        </>
      )}

      {plan.excluded === 0 ? null : (
        <ThemedText variant="bodySmall" tone="muted" testID="batch-excluded">
          {words.batchExcluded(plan.excluded)}
        </ThemedText>
      )}

      {!batch.hasKeystore && plan.items.length > 0 ? (
        <ThemedText variant="bodySmall" tone="muted" testID="batch-no-keystore">
          {NO_KEYSTORE_NOTE}
        </ThemedText>
      ) : offered && !live ? (
        <View style={styles.block}>
          {passphraseField}
          <View style={styles.row}>
            <ThemedButton
              label={words.batchTry}
              accessibilityLabel={words.batchTryA11y}
              variant="secondary"
              onPress={use}
              testID="batch-try-button"
            />
          </View>
        </View>
      ) : offered && live && confirming ? (
        <View style={styles.block} testID="batch-confirm">
          <StatusLine kind="negative" testID="batch-confirm-warning">
            {words.batchWarning(plan.items.length, total)}
          </StatusLine>
          {passphraseField}
        </View>
      ) : null}

      {missing && onOpenYou !== undefined && state.kind !== 'finished' ? (
        <View style={styles.row}>
          <ThemedButton
            label={words.openYou}
            variant="secondary"
            onPress={onOpenYou}
            testID="batch-open-you"
          />
        </View>
      ) : null}

      {state.kind === 'preparing' ? (
        <StatusLine kind="neutral" testID="batch-preparing">
          {WORKING_NOTE}
        </StatusLine>
      ) : null}
      {state.kind === 'wrong' ? (
        <StatusLine kind="negative" live testID="batch-wrong">
          {WRONG_NOTE}
        </StatusLine>
      ) : null}
      {state.kind === 'problem' ? (
        <StatusLine kind="negative" live testID="batch-problem">
          {state.message}
        </StatusLine>
      ) : null}
      {state.kind === 'refused' ? (
        <StatusLine kind="negative" live testID="batch-refused">
          {state.refusal.message}
        </StatusLine>
      ) : null}
      {state.kind === 'finished' ? (
        <StatusLine
          kind={lineKind(describeResult(state.result, !live).tone)}
          live
          large
          testID="batch-result"
        >
          {describeResult(state.result, !live).text}
        </StatusLine>
      ) : null}

      <ThemedText variant="bodySmall" tone="muted" testID="batch-mode-note">
        {live ? LIVE_NOTE : DRY_RUN_NOTE}
      </ThemedText>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  block: { gap: space[8] },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[8] },
  line: { paddingVertical: space[8], borderBottomWidth: 1, gap: space[2] },
});
