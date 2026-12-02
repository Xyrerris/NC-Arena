import { useRouter } from 'expo-router';
import { useCallback } from 'react';

import { PushedPage } from '@/core/design-system';
import { KeystoreSection } from '@/features/keystore';

const TITLE = 'Keystore and purchases';
const BACK_LABEL = 'Back';

/** The wallet keystore, the purchase limits and mode, and what is not settled (ADR-0044). */
export default function WalletRoute() {
  const router = useRouter();
  const back = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace('/you');
  }, [router]);

  return (
    <PushedPage
      title={TITLE}
      back={{ accessibilityLabel: BACK_LABEL, onPress: back, testID: 'you-wallet-back' }}
      testID="you-wallet"
    >
      <KeystoreSection />
    </PushedPage>
  );
}
