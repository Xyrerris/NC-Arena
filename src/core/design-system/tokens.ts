/**
 * Spacing, layout and radius tokens (ARCHITECTURE.md §2.4, §6).
 *
 * Everything is `as const`, so a spacing value that is not in a scale is a type error rather
 * than a review comment. Nothing outside this directory may write a raw spacing number or a raw
 * hex string — enforced by `no-restricted-syntax` in eslint.config.js and checked by
 * `npm run check:tokens`.
 *
 * Colour is not here. It lives in `themes.ts`, per scheme, and a component reads it with
 * `useTheme()`; the static `color` export that used to stand here is gone, and importing it
 * again is a lint error (`no-restricted-imports`, probed by `check:tokens`).
 */

/**
 * Spacing, on a 2 px grid. These are every value the prototype uses and no others, keyed
 * by the value itself: `space[16]` reads as the design does, and `space[15]` does not
 * compile. Two prototype values are snapped — 9 px and 58 px, to 8 and 56 — because a
 * scale with a 9 in it is a list.
 */
export const space = {
  0: 0,
  2: 2,
  4: 4,
  6: 6,
  8: 8,
  10: 10,
  12: 12,
  14: 14,
  16: 16,
  18: 18,
  20: 20,
  22: 22,
  26: 26,
  28: 28,
  40: 40,
  56: 56,
} as const;

/** Recurring roles, so a screen says what it means rather than how many pixels. */
export const layout = {
  screenGutter: space[22],
  cardPadding: space[16],
  cardGap: space[12],
  rowGap: space[14],
  sectionGap: space[28],
  /** Android touch-target minimum. Sort chips are ~30 dp in the prototype (defect 9). */
  minTouchTarget: 48,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  pill: 9999,
} as const;

export type Space = (typeof space)[keyof typeof space];
export type Radius = (typeof radius)[keyof typeof radius];
