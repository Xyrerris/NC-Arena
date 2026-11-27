/** At and above this OS font scale, rows stack and inline extras move out (CHECKPOINT_5 §2). */
export const STACK_FONT_SCALE = 1.5;

/** A sheet is not a screen: its title stops growing here (CHECKPOINT_7, Q3). */
export const SHEET_TITLE_MAX_SCALE = 1.3;

/**
 * The exact CP in the detail hero stops growing here: past it, it runs off a 360 dp screen
 * (CHECKPOINT_7, Q1). Nowhere else.
 */
export const HERO_MAX_SCALE = 1.5;

/** The rank column is about three digits of the live text size; React Native has no `em`. */
export const RANK_COLUMN_EMS = 2.1;
