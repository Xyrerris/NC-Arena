/**
 * Whether this device is paired to an account — what may be promised about a change reaching it.
 * Not the opposite of `useCanLinkAccount`: a build with no backend is neither.
 *
 * The same store and announcement as `useNeedsAccount`, and a boolean, never the key.
 */

import { useSyncExternalStore } from 'react';

import { useArenaData } from './arenaContext';

export const useIsPaired = (): boolean => {
  const { repository } = useArenaData();
  return useSyncExternalStore(repository.subscribeAccount, repository.isPaired);
};
