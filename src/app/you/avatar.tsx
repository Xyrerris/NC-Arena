import { useRouter } from 'expo-router';
import { useCallback } from 'react';

import { PushedPage } from '@/core/design-system';
import { ViewerAvatarSection } from '@/features/viewerAvatar';

const TITLE = 'Nine Chronicles avatar';
const BACK_LABEL = 'Back';

/** Which Nine Chronicles avatar you play (ADR-0044). Collection's "Open You" lands here. */
export default function AvatarRoute() {
  const router = useRouter();
  const back = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace('/you');
  }, [router]);
  const chooseViewer = useCallback(() => router.push('/me'), [router]);

  return (
    <PushedPage
      title={TITLE}
      back={{ accessibilityLabel: BACK_LABEL, onPress: back, testID: 'you-avatar-back' }}
      testID="you-avatar"
    >
      <ViewerAvatarSection onChooseViewer={chooseViewer} />
    </PushedPage>
  );
}
