/**
 * Enhancing a rune (ADR-0056, ADR-0058): how many levels, from one to all that can be paid now, what
 * they cost together and what they leave. It opens on the most.
 */

import { useState } from 'react';

import type { AvatarRunes } from '@/core/common';
import { limitRefusal } from '@/core/common/purchasePolicy';
import type { RuneStep } from '@/core/common/runeEnhancement';
import { useArenaData } from '@/core/data';
import { ThemedText } from '@/core/design-system';
import type { ViewerAvatar } from '@/core/model';

import { LevelPicker } from './LevelPicker';
import { SpendSheet } from './SpendSheet';
import { costOf, enhanceWords, leftAfter } from './enhanceState';
import type { Settling } from './settling';
import { canChange } from './spendState';
import { runesStrings as words } from './strings';
import { useEnhance } from './useEnhance';

export interface EnhanceSheetProps {
  avatar: ViewerAvatar;
  name: string;
  /** One level, two and so on: `steps[n - 1]` climbs `n`. */
  steps: readonly RuneStep[];
  /** What the avatar had when the sheet was opened. */
  held: AvatarRunes;
  /** What that many levels give. */
  gainOf: (levels: number) => string | null;
  onClose: () => void;
  settling: Settling;
}

export function EnhanceSheet({ steps, ...rest }: EnhanceSheetProps) {
  const [levels, setLevels] = useState(steps.length);
  const step = steps[levels - 1];
  return step === undefined ? null : (
    <Chosen {...rest} step={step} max={steps.length} onLevels={setLevels} />
  );
}

interface ChosenProps extends Omit<EnhanceSheetProps, 'steps'> {
  step: RuneStep;
  max: number;
  onLevels: (levels: number) => void;
}

function Chosen({
  avatar,
  name,
  step,
  max,
  onLevels,
  held,
  gainOf,
  onClose,
  settling,
}: ChosenProps) {
  const { purchases } = useArenaData();
  const spend = useEnhance(avatar, step, settling);
  const cost = costOf(step);
  const to = step.from + step.levels;
  const gain = gainOf(step.levels);
  const over =
    purchases === undefined || step.ncg === 0 ? null : limitRefusal(step.ncg, purchases.getLimit());
  return (
    <SpendSheet
      id="enhance"
      title={words.enhanceTitle}
      closeA11y={words.enhanceCloseA11y}
      name={name}
      spend={spend}
      own={enhanceWords(step)}
      cost={cost}
      labels={{
        dry: words.enhanceTry,
        live: words.enhanceReal,
        confirm: words.enhanceConfirm(to),
      }}
      liveNote={words.enhanceLiveNote}
      blocked={over?.message ?? null}
      onClose={onClose}
    >
      <ThemedText variant="bodyMedium" tone="strong" testID="enhance-levels">
        {words.enhanceLevels(step.from, to)}
      </ThemedText>
      {max === 1 || !canChange(spend.state) ? null : (
        <LevelPicker
          id="enhance"
          value={step.levels}
          max={max}
          text={words.enhanceCount(step.levels)}
          first={{ label: words.enhanceOne, selected: step.levels === 1 }}
          last={{ label: words.enhanceMax(step.from + max), selected: step.levels === max }}
          onChange={(levels) => {
            spend.reset();
            onLevels(levels);
          }}
        />
      )}
      <ThemedText variant="bodyMedium" tone="body" testID="enhance-cost">
        {words.spendCost(cost)}
      </ThemedText>
      <ThemedText variant="bodySmall" tone="muted" testID="enhance-left">
        {words.spendLeft(leftAfter(step, held))}
      </ThemedText>
      {gain === null ? null : (
        <ThemedText variant="bodySmall" tone="muted" testID="enhance-gain">
          {gain}
        </ThemedText>
      )}
    </SpendSheet>
  );
}
