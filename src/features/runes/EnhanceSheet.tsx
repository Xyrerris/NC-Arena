/** Enhancing a rune by one level (ADR-0056): what it costs and what it leaves. */

import type { AvatarRunes } from '@/core/common';
import type { RuneStep } from '@/core/common/runeEnhancement';
import { ThemedText } from '@/core/design-system';
import type { ViewerAvatar } from '@/core/model';

import { SpendSheet } from './SpendSheet';
import { costOf, enhanceWords, leftAfter } from './enhanceState';
import { runesStrings as words } from './strings';
import { useEnhance } from './useEnhance';

export interface EnhanceSheetProps {
  avatar: ViewerAvatar;
  name: string;
  step: RuneStep;
  /** What the avatar had when the sheet was opened. */
  held: AvatarRunes;
  /** What the level gives, as the row says it. */
  gain: string | null;
  onClose: () => void;
  onEnhanced: () => void;
}

export function EnhanceSheet({
  avatar,
  name,
  step,
  held,
  gain,
  onClose,
  onEnhanced,
}: EnhanceSheetProps) {
  const cost = costOf(step);
  return (
    <SpendSheet
      id="enhance"
      title={words.enhanceTitle}
      closeA11y={words.enhanceCloseA11y}
      name={name}
      spend={useEnhance(avatar, step, onEnhanced)}
      own={enhanceWords(step)}
      cost={cost}
      labels={{
        dry: words.enhanceTry,
        live: words.enhanceReal,
        confirm: words.enhanceConfirm(step.from + 1),
      }}
      liveNote={words.enhanceLiveNote}
      onClose={onClose}
    >
      <ThemedText variant="bodyMedium" tone="strong" testID="enhance-levels">
        {words.enhanceLevels(step.from, step.from + 1)}
      </ThemedText>
      <ThemedText variant="bodyMedium" tone="body" testID="enhance-cost">
        {words.spendCost(cost)}
      </ThemedText>
      <ThemedText variant="bodySmall" tone="muted" testID="enhance-left">
        {words.spendLeft(leftAfter(step, held))}
      </ThemedText>
      {gain === null ? null : (
        <ThemedText variant="bodySmall" tone="muted">
          {gain}
        </ThemedText>
      )}
    </SpendSheet>
  );
}
