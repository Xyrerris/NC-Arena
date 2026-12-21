/**
 * The "You" screen's account row (ADR-0038): the way back to pairing for a device that skipped
 * it. Absent once paired, or in a build with no backend.
 */

import { useCanLinkAccount } from '@/core/data';
import { NavRow } from '@/core/design-system';

import { ROW_SUMMARY, ROW_TITLE } from './accountSetupUiState';

export function YouAccountRow({ onPress }: { onPress: () => void }) {
  const canLink = useCanLinkAccount();
  if (!canLink) return null;

  return (
    <NavRow title={ROW_TITLE} summary={ROW_SUMMARY} onPress={onPress} testID="you-row-account" />
  );
}
