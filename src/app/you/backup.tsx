import { useRouter } from 'expo-router';
import { useCallback } from 'react';

import { PushedPage } from '@/core/design-system';
import { RosterBackupControls } from '@/features/rosterBackup';

const TITLE = 'Roster backup';
const BACK_LABEL = 'Back';

/** Export and import of the roster (ADR-0033). Reachable with nobody chosen. */
export default function BackupRoute() {
  const router = useRouter();
  const back = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace('/you');
  }, [router]);

  return (
    <PushedPage
      title={TITLE}
      back={{ accessibilityLabel: BACK_LABEL, onPress: back, testID: 'you-backup-back' }}
      testID="you-backup"
    >
      <RosterBackupControls />
    </PushedPage>
  );
}
