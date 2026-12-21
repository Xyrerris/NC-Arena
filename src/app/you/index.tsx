import { useRouter } from 'expo-router';
import { useCallback } from 'react';

import { PushedPage } from '@/core/design-system';
import { YouAccountRow } from '@/features/accountSetup';
import { YouWalletRows } from '@/features/keystore';
import { YouPlayerRow } from '@/features/playerForm';
import { YouBackupRow } from '@/features/rosterBackup';
import { YouAvatarRow } from '@/features/viewerAvatar';

// Constants here rather than in a `strings.ts`: every file under `src/app` is a route.
const TITLE = 'You';
const BACK_LABEL = 'Back';

/**
 * "You": one row for each thing that is about this person or this device, opened from the person
 * icon in a section's bar. It replaces the block that sat under the `/me` form (ADR-0033,
 * ADR-0038).
 *
 * Each row belongs to its feature and the route stacks them, which is what a route is for: a
 * feature may not import another (ARCHITECTURE.md §4).
 */
export default function YouRoute() {
  const router = useRouter();
  const back = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }, [router]);

  return (
    <PushedPage
      title={TITLE}
      back={{ accessibilityLabel: BACK_LABEL, onPress: back, testID: 'you-back' }}
      testID="you"
    >
      <YouPlayerRow onPress={() => router.push('/me')} />
      <YouAvatarRow onPress={() => router.push('/you/avatar')} />
      <YouWalletRows onPress={() => router.push('/you/wallet')} />
      <YouBackupRow onPress={() => router.push('/you/backup')} />
      <YouAccountRow onPress={() => router.push('/account')} />
    </PushedPage>
  );
}
