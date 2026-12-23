/**
 * Reading the node's raw rune state: the hex of a Bencodex list with one `[runeId, level]` per rune,
 * both written as text. It throws on anything else: a skipped entry would be a rune shown as missing.
 */

import { decodeBencodex, hexToBytes, type BencodexValue } from '../common/bencodex';

const whole = (value: BencodexValue | undefined): number => {
  const number = typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : Number.NaN;
  if (!Number.isSafeInteger(number)) throw new Error('a rune is in an unknown layout');
  return number;
};

/** Rune id to level. */
export function parseRuneState(hex: string): ReadonlyMap<number, number> {
  const state = decodeBencodex(hexToBytes(hex));
  if (!Array.isArray(state)) throw new Error('the rune state is not a list');
  const levels = new Map<number, number>();
  for (const entry of state as readonly BencodexValue[]) {
    if (!Array.isArray(entry) || entry.length !== 2) {
      throw new Error('a rune is in an unknown layout');
    }
    const id = whole(entry[0]);
    if (levels.has(id)) throw new Error(`rune ${id} is listed twice`);
    levels.set(id, whole(entry[1]));
  }
  return levels;
}
