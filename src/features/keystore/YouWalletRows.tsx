/**
 * The "You" screen's wallet rows: unsettled purchases first, only while there are any, then the
 * keystore with the mode and the limit.
 *
 * Read again on every focus. The wallet page is pushed over this list and writes to a store with
 * nothing to subscribe to, so a reading taken once would still be on screen after the change.
 */

import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { parseKeystore } from '@/core/common/keystore';
import { purchaseLogOver, unsettledRecords } from '@/core/common/purchaseLog';
import { LIVE_SENDING_BUILT, resolveMode } from '@/core/common/purchasePolicy';
import { useArenaData } from '@/core/data';
import { NavRow } from '@/core/design-system';

import { PAGE_TITLE, UNSETTLED_TITLE, unsettledSummary, walletSummary } from './keystoreUiState';

export interface YouWalletRowsProps {
  onPress: () => void;
  /** Whether this build can send. Defaults to the build's own switch; a test passes it. */
  liveBuilt?: boolean;
}

export function YouWalletRows({ onPress, liveBuilt = LIVE_SENDING_BUILT }: YouWalletRowsProps) {
  const { keystore, purchases } = useArenaData();

  const read = useCallback(() => {
    const text = keystore?.get() ?? null;
    return {
      saved: text !== null && parseKeystore(text).ok,
      live: resolveMode(purchases?.getMode() ?? null, liveBuilt) === 'live',
      limit: purchases?.getLimit() ?? null,
      unsettled:
        purchases === undefined
          ? 0
          : unsettledRecords(
              purchaseLogOver({ get: purchases.getLog, set: purchases.setLog }).read().records,
            ).length,
    };
  }, [keystore, liveBuilt, purchases]);

  const [view, setView] = useState(read);
  useFocusEffect(useCallback(() => setView(read()), [read]));

  return (
    <>
      {view.unsettled === 0 ? null : (
        <NavRow
          title={UNSETTLED_TITLE}
          summary={unsettledSummary(view.unsettled)}
          alert
          onPress={onPress}
          testID="you-row-unsettled"
        />
      )}
      <NavRow
        title={PAGE_TITLE}
        summary={walletSummary(view)}
        alert={view.live}
        onPress={onPress}
        testID="you-row-wallet"
      />
    </>
  );
}
