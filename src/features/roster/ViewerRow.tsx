/**
 * Your avatar, as a row of the ladder (ADR-0008, redrawn): the rank it is given, the rounded and
 * the exact combat power, and a press that opens your page.
 */

import { ListRow, ThemedText } from '@/core/design-system';
import type { PlayerId } from '@/core/model';

import type { ViewerCardUi } from './rosterUiState';
import { rosterStrings } from './strings';

export interface ViewerRowProps {
  viewer: ViewerCardUi;
  onPress: (id: PlayerId) => void;
}

export function ViewerRow({ viewer, onPress }: ViewerRowProps) {
  const score = rosterStrings.score(viewer.score);
  return (
    <ListRow
      accessibilityLabel={rosterStrings.viewerAnnouncement({
        rank: viewer.rank,
        name: viewer.name,
        combatPower: viewer.combatPowerExact,
        combatPowerShort: viewer.combatPowerShort,
        score,
      })}
      eyebrow={rosterStrings.viewerEyebrow}
      last
      leading={
        <ThemedText variant="displayRank" tone="accent">
          {String(viewer.rank).padStart(2, '0')}
        </ThemedText>
      }
      onPress={() => onPress(viewer.id)}
      subtitle={score}
      testID="viewer-card"
      title={viewer.name}
      trailing={
        <>
          {/* One line each, shrunk if it must be: a figure broken in two reads as two. */}
          <ThemedText variant="numericHero" tone="primary" numberOfLines={1} adjustsFontSizeToFit>
            {viewer.combatPowerShort}
          </ThemedText>
          <ThemedText variant="numericSmall" tone="muted" numberOfLines={1} adjustsFontSizeToFit>
            {rosterStrings.combatPower(viewer.combatPowerExact)}
          </ThemedText>
        </>
      }
    />
  );
}
