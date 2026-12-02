/**
 * The "You" screen's backup row. The way to a backup must not depend on there being a player to
 * be (ADR-0033): a phone that has just been wiped is the one that needs the import.
 */

import { useArenaData } from '@/core/data';
import { NavRow } from '@/core/design-system';

import { PAGE_TITLE, rowSummary } from './rosterBackupUiState';

export function YouBackupRow({ onPress }: { onPress: () => void }) {
  const { repository, useLiveData } = useArenaData();
  const { data: players, loaded } = useLiveData(repository.observeRosterSize(), []);

  return (
    <NavRow
      title={PAGE_TITLE}
      summary={loaded ? rowSummary(players) : undefined}
      onPress={onPress}
      testID="you-row-backup"
    />
  );
}
