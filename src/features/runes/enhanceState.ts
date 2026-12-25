/** What the enhancement sheet says, as plain values. */

import { statFormatter, type AvatarRunes } from '@/core/common';
import type { RuneStep } from '@/core/common/runeEnhancement';
import { formatNcg } from '@/core/purchase';

import type { SpendWords } from './spendState';
import { runesStrings as words } from './strings';

const amounts = (stones: number, crystal: number, ncg: number, step: RuneStep): string =>
  [
    words.enhanceStones(statFormatter.exact(stones)),
    step.crystal === 0 ? null : words.crystal(statFormatter.exact(crystal)),
    step.ncg === 0 ? null : words.ncg(formatNcg(ncg)),
  ]
    .filter((part) => part !== null)
    .join(' · ');

export const costOf = (step: RuneStep): string =>
  amounts(step.stones, step.crystal, step.ncg, step);

export const leftAfter = (step: RuneStep, held: AvatarRunes): string =>
  amounts(
    (held.stones.get(step.ticker) ?? 0) - step.stones,
    held.crystal - step.crystal,
    held.ncg - step.ncg,
    step,
  );

export const enhanceWords = (step: RuneStep): SpendWords => ({
  confirmed: (id) => words.enhanceDone(step.from + step.levels, id),
  unknown: words.enhanceUnknown,
});
