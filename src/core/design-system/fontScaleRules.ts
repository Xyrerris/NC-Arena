/** At and above this OS font scale, rows stack and inline extras move out (CHECKPOINT_5 §2). */
export const STACK_FONT_SCALE = 1.5;

/**
 * A narrow screen runs out of width before 1.5: at about 360 dp and 1.45 the hero figure of a row took
 * so much of it that a name broke inside its word ("Xyrer ris"). A row stacks from here on one.
 */
export const NARROW_STACK_FONT_SCALE = 1.3;
export const NARROW_WIDTH_DP = 380;

/** Whether a row drops its trailing block under its text, at this OS font scale and window width. */
export const stacksAt = (fontScale: number, windowWidth: number): boolean =>
  fontScale >= STACK_FONT_SCALE ||
  (fontScale >= NARROW_STACK_FONT_SCALE && windowWidth <= NARROW_WIDTH_DP);

/** A sheet is not a screen: its title stops growing here (CHECKPOINT_7, Q3). */
export const SHEET_TITLE_MAX_SCALE = 1.3;

/**
 * A section bar's label stops growing here: with four sections on a 360 dp screen each has 90 dp, and
 * at 200 % "Collection" broke inside the word.
 */
export const TAB_LABEL_MAX_SCALE = 1.7;

/** The rank column is about three digits of the live text size; React Native has no `em`. */
export const RANK_COLUMN_EMS = 2.1;

/**
 * A glyph grows with the text it sits beside, up to here: a 22 dp icon stays inside the 44 dp
 * target at 1.5, and a drawn mark that stayed small at 200 % read as detached from its line (N9).
 */
export const GLYPH_MAX_SCALE = 1.5;

/** How much a drawn glyph is enlarged at this OS font scale: never smaller, never past the cap. */
export const glyphScale = (fontScale: number): number =>
  Math.min(GLYPH_MAX_SCALE, Math.max(1, fontScale));
