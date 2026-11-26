/** At and above this OS font scale, rows stack and inline extras move out (CHECKPOINT_5 §2). */
export const STACK_FONT_SCALE = 1.5;

/** A sheet is not a screen: its title stops growing here (CHECKPOINT_7, Q3). */
export const SHEET_TITLE_MAX_SCALE = 1.3;

/** The rank column is about three digits of the live text size; React Native has no `em`. */
export const RANK_COLUMN_EMS = 2.1;
