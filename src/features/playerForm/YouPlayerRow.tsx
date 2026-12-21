/**
 * The "You" screen's first row: who you are, or the question while nobody is chosen.
 */

import { statFormatter } from '@/core/common';
import { useArenaData, useViewerId } from '@/core/data';
import { NavRow } from '@/core/design-system';

import { playerFormStrings } from './strings';

export function YouPlayerRow({ onPress }: { onPress: () => void }) {
  const { repository, useLiveData } = useArenaData();
  const viewerId = useViewerId();
  const { data: viewer, loaded } = useLiveData(repository.observeViewer(), [viewerId]);

  return (
    <NavRow
      // By the stored choice, which is known at once: the player's row is read after it.
      title={viewerId === null ? playerFormStrings.whoAreYou : playerFormStrings.youRowTitle}
      summary={
        viewerId === null
          ? playerFormStrings.youRowNobody
          : !loaded || viewer === null
            ? undefined
            : playerFormStrings.youRowSummary(
                viewer.name,
                viewer.level,
                statFormatter.combatPowerShort(viewer.combatPower),
              )
      }
      onPress={onPress}
      testID="you-row-player"
    />
  );
}
