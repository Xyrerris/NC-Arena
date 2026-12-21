/**
 * The "try buying" block of the purchase card (ADR-0044, step D).
 *
 * **In the default mode** it is a passphrase field and a button that runs the purchase as a dry run,
 * and it says again that nothing is sent. **In live mode** — which the person has to have turned on,
 * and which a build without sending cannot reach — pressing the button does not pay: it opens a
 * confirmation that says what it will cost and that it cannot be undone, and asks for the passphrase
 * there, at the moment of paying. Only its own button, carrying the price, pays.
 *
 * In live mode the action is pinned in the sheet's footer (the one filled action of the screen), with
 * Back or Cancel beside it as text; in the default mode the buttons sit in the body, Back last.
 *
 * The passphrase lives in this component's state only for as long as it takes to type, and is
 * emptied the moment it is used — it is handed to the attempt as an argument and not kept anywhere.
 * After a purchase has gone through, or while one is in flight, no button offers to buy again.
 */

import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { MarketListing } from '@/core/common';
import type { Planet } from '@/core/model';
import {
  SheetActions,
  SheetFooter,
  StatusLine,
  ThemedButton,
  ThemedField,
  ThemedText,
  space,
} from '@/core/design-system';

import {
  BUY_LABEL,
  CANCEL_LABEL,
  CONFIRM_LABEL,
  CONFIRM_WARNING,
  DRY_RUN_NOTE,
  LIVE_NOTE,
  NO_KEYSTORE_NOTE,
  PASSPHRASE_HINT,
  PASSPHRASE_LABEL,
  TRY_LABEL,
  describeAttempt,
  formatNcg,
  purchaseStrings,
} from '@/core/purchase';
import type { PurchaseCheck } from './purchaseCardState';
import { collectionStrings as words } from './strings';
import { usePurchaseAttempt } from './usePurchaseAttempt';

export interface PurchaseTryProps {
  planet: Planet;
  shown: MarketListing;
  /** What the offer is called, for the confirmation. */
  label: string;
  check: PurchaseCheck;
  /** Back to the listings: the last control of the card, whatever state it is in. */
  onBack: () => void;
  /** Leaves for the page where the keystore is imported. */
  onOpenYou?: () => void;
  /** Told once, when the chain has confirmed the purchase: the listing is gone from the market. */
  onBought?: (productId: string) => void;
}

export function PurchaseTry({
  planet,
  shown,
  label,
  check,
  onBack,
  onOpenYou,
  onBought,
}: PurchaseTryProps) {
  const attempt = usePurchaseAttempt(planet, shown, check);
  const confirmed = attempt.state.kind === 'settled' && attempt.state.outcome.kind === 'confirmed';
  const told = useRef(onBought);
  useEffect(() => {
    told.current = onBought;
  }, [onBought]);
  useEffect(() => {
    if (confirmed) told.current?.(shown.productId);
  }, [confirmed, shown.productId]);
  const [passphrase, setPassphrase] = useState('');
  const [confirming, setConfirming] = useState(false);
  const result = describeAttempt(attempt.state);
  const live = attempt.mode === 'live';
  const price = formatNcg(shown.price);

  const back = (
    <ThemedButton
      label={words.purchaseBack}
      accessibilityLabel={words.purchaseBackA11y}
      variant="quiet"
      onPress={onBack}
      testID="purchase-back"
    />
  );

  if (!attempt.hasKeystore) {
    return (
      <View style={styles.block}>
        <ThemedText variant="bodySmall" tone="muted" testID="purchase-no-keystore">
          {NO_KEYSTORE_NOTE}
        </ThemedText>
        <View style={styles.row}>
          {back}
          {onOpenYou === undefined ? null : (
            <ThemedButton
              label={purchaseStrings.openYou}
              variant="secondary"
              onPress={onOpenYou}
              testID="purchase-open-you"
            />
          )}
        </View>
      </View>
    );
  }

  const inFlight = attempt.state.kind === 'working' || attempt.state.kind === 'waiting';
  // The send got no clear answer: the piece may be bought already. "Buy for real" is not offered
  // again until the person has looked at the inventory and the balance, as the message says.
  const unknown = attempt.state.kind === 'settled' && attempt.state.outcome.kind === 'unknown';
  // A finished dry run leaves nothing to press, as in the batch sheet; the way back is what is left.
  const dryDone = attempt.state.kind === 'done' && attempt.state.outcome.kind === 'dry-run';
  const bought = confirmed;
  const use = (): void => {
    const typed = passphrase;
    setPassphrase('');
    setConfirming(false);
    attempt.onTry(typed);
  };

  const passphraseField = (
    <ThemedField
      label={PASSPHRASE_LABEL}
      value={passphrase}
      onChangeText={setPassphrase}
      hint={PASSPHRASE_HINT}
      secret
      testID="purchase-passphrase"
    />
  );

  // The one filled action of the sheet, pinned, with its way out beside it. Absent once there is
  // nothing left to press: bought, in flight, or of unknown fate.
  const pinned =
    !live || bought || inFlight || unknown ? null : confirming ? (
      <SheetActions
        primary={
          <ThemedButton
            label={CONFIRM_LABEL(price)}
            onPress={use}
            testID="purchase-confirm-button"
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
            testID="purchase-confirm-cancel"
          />
        }
      />
    ) : (
      <SheetActions
        primary={
          <ThemedButton
            label={BUY_LABEL(price)}
            onPress={() => setConfirming(true)}
            testID="purchase-buy-button"
          />
        }
        way={back}
      />
    );

  return (
    <View style={styles.block} testID="purchase-try">
      {pinned === null ? null : <SheetFooter>{pinned}</SheetFooter>}

      {!live ? (
        dryDone ? null : (
          <>
            {passphraseField}
            <View style={styles.row}>
              <ThemedButton
                label={TRY_LABEL}
                variant="secondary"
                busy={attempt.state.kind === 'working'}
                onPress={use}
                testID="purchase-try-button"
              />
            </View>
          </>
        )
      ) : confirming && pinned !== null ? (
        <View style={styles.block} testID="purchase-confirm">
          <StatusLine kind="negative" testID="purchase-confirm-warning">
            {CONFIRM_WARNING(label, price)}
          </StatusLine>
          {passphraseField}
        </View>
      ) : null}

      {result.text === null ? null : (
        <StatusLine
          kind={
            result.tone === 'negative'
              ? 'negative'
              : result.tone === 'accent'
                ? 'accent'
                : 'neutral'
          }
          live
          testID={`purchase-attempt-${attempt.state.kind}`}
        >
          {result.text}
        </StatusLine>
      )}
      <ThemedText variant="bodySmall" tone="muted" testID="purchase-dry-note">
        {live ? LIVE_NOTE : DRY_RUN_NOTE}
      </ThemedText>

      {/* With nothing pinned the way back sits last, in the body. */}
      {pinned === null ? <View style={styles.row}>{back}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  block: { gap: space[8] },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[8] },
});
