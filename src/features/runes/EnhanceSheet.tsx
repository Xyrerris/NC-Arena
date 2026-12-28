/**
 * Enhancing a rune (ADR-0056, ADR-0058): how many levels, from one to all that can be paid now, what
 * they cost together and what they leave. It opens on the most.
 */

import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { AvatarRunes } from '@/core/common';
import { limitRefusal } from '@/core/common/purchasePolicy';
import type { RuneStep } from '@/core/common/runeEnhancement';
import { useArenaData } from '@/core/data';
import { FilterChip, IconButton, ThemedText, space } from '@/core/design-system';
import type { ViewerAvatar } from '@/core/model';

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
        <Levels
          levels={step.levels}
          top={step.from + max}
          max={max}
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

/** A rune can have hundreds of levels to climb: past this many, the choice also moves by it. */
const STRIDE = 10;

function Levels({
  levels,
  max,
  top,
  onChange,
}: {
  levels: number;
  max: number;
  top: number;
  onChange: (levels: number) => void;
}) {
  const go = (to: number): void => onChange(Math.min(max, Math.max(1, to)));
  return (
    <View>
      <View style={styles.row}>
        <IconButton
          icon="minus"
          accessibilityLabel={words.enhanceFewer}
          disabled={levels === 1}
          onPress={() => go(levels - 1)}
          testID="enhance-fewer"
        />
        <ThemedText
          variant="titleMedium"
          tone="primary"
          align="center"
          style={styles.count}
          accessibilityLiveRegion="polite"
          testID="enhance-count"
        >
          {words.enhanceCount(levels)}
        </ThemedText>
        <IconButton
          icon="plus"
          accessibilityLabel={words.enhanceMore}
          disabled={levels === max}
          onPress={() => go(levels + 1)}
          testID="enhance-more"
        />
      </View>
      <View style={styles.row}>
        <FilterChip
          label={words.enhanceOne}
          selected={levels === 1}
          onPress={() => go(1)}
          testID="enhance-one"
        />
        {max <= STRIDE
          ? null
          : [-STRIDE, STRIDE].map((by) => (
              <FilterChip
                key={by}
                label={words.enhanceBy(by)}
                accessibilityLabel={words.enhanceByA11y(by)}
                selected={false}
                onPress={() => go(levels + by)}
                testID={`enhance-by-${by}`}
              />
            ))}
        <FilterChip
          label={words.enhanceMax(top)}
          selected={levels === max}
          onPress={() => go(max)}
          testID="enhance-max"
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[8] },
  count: { minWidth: space[56] },
});
