/**
 * The person icon of this section's bar: the way to "You". Neutral, because it is navigation and
 * not the section's own action.
 */

import { useRouter } from 'expo-router';
import { useCallback, useMemo } from 'react';

import type { AppBarAction } from '@/core/design-system';

import { rosterStrings } from './strings';

export const useYouAction = (): AppBarAction => {
  const router = useRouter();
  const open = useCallback(() => router.push('/you'), [router]);
  return useMemo(
    () => ({
      icon: 'person',
      tone: 'strong',
      accessibilityLabel: rosterStrings.youA11y,
      onPress: open,
      testID: 'roster-you',
    }),
    [open],
  );
};
