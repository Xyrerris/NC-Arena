/**
 * The "You" screen's avatar row. It stays a row like the others with nobody chosen: its page says
 * why there is nothing to set yet, which a disabled row would hide.
 *
 * The summary is what is stored: planet and address. The avatar's name is on the chain, and the
 * list does not read the chain to draw itself.
 */

import { useViewerAvatar, useViewerId } from '@/core/data';
import { NavRow } from '@/core/design-system';

import {
  NO_AVATAR_SUMMARY,
  NO_VIEWER_SUMMARY,
  PAGE_TITLE,
  describeAvatar,
} from './viewerAvatarUiState';

export function YouAvatarRow({ onPress }: { onPress: () => void }) {
  const viewerId = useViewerId();
  const avatar = useViewerAvatar();

  return (
    <NavRow
      title={PAGE_TITLE}
      summary={
        viewerId === null
          ? NO_VIEWER_SUMMARY
          : avatar === null
            ? NO_AVATAR_SUMMARY
            : describeAvatar(avatar)
      }
      onPress={onPress}
      testID="you-row-avatar"
    />
  );
}
