/**
 * The two colour schemes of the redesign (docs/redesign/CHECKPOINT_5.md §1, approved 2026-11-20).
 *
 * Dark is a deep green-black with ivory text; light is paper with neutral lists. Text tiers are
 * **solid per-scheme values**, not alpha: alpha text changes contrast with whatever sits under it,
 * a solid value does not. `themes.test.ts` asserts the contrast table of the document for both
 * schemes, so an edit that breaks AA fails in the fast project.
 *
 * This file is pure data (no react-native import) so the fast Node test project can load it.
 * `useTheme.ts` picks a scheme from the OS. The static `color` alias that used to live in
 * `tokens.ts` is gone (CHECKPOINT_8, step 18), so this is the only palette.
 */

/** Raw palette. Never referenced outside this file. */
const dark = {
  background: '#07100d',
  surface: '#0e1a16',
  raised: '#14241e',
  ink: '236, 230, 216',
  accent: '#5fd6a2',
  accentRgb: '95, 214, 162',
  accentBright: '#8ce6c1',
  onAccent: '#07100d',
} as const;

const light = {
  background: '#f1eee6',
  surface: '#faf8f2',
  raised: '#ffffff',
  ink: '20, 32, 27',
  accent: '#0f7a54',
  accentRgb: '15, 122, 84',
  accentBright: '#0b6141',
  onAccent: '#faf8f2',
} as const;

const rgba = (rgb: string, alpha: number) => `rgba(${rgb}, ${alpha})`;

export interface ColorScheme {
  /** The screen itself. */
  background: string;
  /** Viewer card, inset groups, the bottom bar. */
  surface: string;
  /** Sheets, dialogs, toasts, a group inside a sheet. */
  raised: string;
  text: {
    /** Titles, exact values. */
    primary: string;
    /** Emphasis in body copy. */
    strong: string;
    /** Body copy, record lines. */
    body: string;
    /** Secondary labels. */
    muted: string;
    /** The floor. Light collapses onto `muted`: a fifth tier would sit under 4.5:1 on paper. */
    subtle: string;
  };
  /** The one filled action, selected tab, links, focus ring. */
  accent: string;
  /** Pressed state of the filled action. */
  accentBright: string;
  /** Anything painted on `accent`. */
  onAccent: string;
  negative: string;
  warning: string;
  info: string;
  /** Same hue as the brand on purpose. */
  success: string;
  /** Hairlines between list rows. Decorative: not held to 3:1. */
  divider: string;
  /** Field and secondary-button outlines. Held to 3:1 (WCAG 1.4.11). */
  border: string;
  /** Pressed row, unselected chip, skeleton. Decorative. */
  fill: string;
  /** Selected row / chip background, focused field. Never carries accent text in light. */
  accentWash: string;
  /** The current row in a list (the picker's choice, the viewer's own row). Decorative. */
  accentWashFaint: string;
  /** Disabled controls. Exempt from AA by WCAG 1.4.3. */
  disabled: string;
  /** Behind sheets and dialogs. Decorative. */
  scrim: string;
  compare: { mine: string; theirs: string };
}

export const darkScheme: ColorScheme = {
  background: dark.background,
  surface: dark.surface,
  raised: dark.raised,
  text: {
    primary: '#ece6d8',
    strong: '#c3bfb3',
    body: '#a59f90',
    muted: '#9a998f',
    subtle: '#8c8c83',
  },
  accent: dark.accent,
  accentBright: dark.accentBright,
  onAccent: dark.onAccent,
  negative: '#e0705f',
  warning: '#e6b450',
  info: '#7fb6e8',
  success: dark.accent,
  divider: rgba(dark.ink, 0.14),
  border: rgba(dark.ink, 0.4),
  fill: rgba(dark.ink, 0.07),
  accentWash: rgba(dark.accentRgb, 0.16),
  accentWashFaint: rgba(dark.accentRgb, 0.06),
  disabled: rgba(dark.ink, 0.32),
  scrim: 'rgba(0, 0, 0, 0.52)',
  // The opponent's bar is neutral, not red: leading on a stat is not an error (N7).
  compare: { mine: dark.accent, theirs: '#8c8c83' },
};

export const lightScheme: ColorScheme = {
  background: light.background,
  surface: light.surface,
  raised: light.raised,
  text: {
    primary: '#14201b',
    strong: '#3c4540',
    body: '#5c6259',
    muted: '#646a64',
    subtle: '#646a64',
  },
  accent: light.accent,
  accentBright: light.accentBright,
  onAccent: light.onAccent,
  negative: '#b53d2c',
  warning: '#8a5a00',
  info: '#1f5f9e',
  success: light.accent,
  divider: rgba(light.ink, 0.16),
  border: rgba(light.ink, 0.5),
  fill: rgba(light.ink, 0.07),
  accentWash: rgba(light.accentRgb, 0.16),
  accentWashFaint: rgba(light.accentRgb, 0.06),
  disabled: rgba(light.ink, 0.32),
  scrim: 'rgba(0, 0, 0, 0.52)',
  compare: { mine: light.accent, theirs: '#646a64' },
};

export const colorSchemes = { dark: darkScheme, light: lightScheme } as const;
export type SchemeName = keyof typeof colorSchemes;

/** What the app does when the OS does not say. */
export const DEFAULT_SCHEME: SchemeName = 'dark';

/**
 * The light scheme is ON (CHECKPOINT_8, step 19): the static alias it waited for is gone, and
 * `userInterfaceStyle: 'automatic'` in `app.config.ts` lets the OS ask for it. The flag stays as the
 * one switch back to dark-only should a screen turn out wrong in light.
 */
export const LIGHT_SCHEME_ENABLED = true;

/** Pure, so it is testable without react-native: the OS value in, a scheme name out. */
export const resolveScheme = (
  osScheme: string | null | undefined,
  lightEnabled: boolean = LIGHT_SCHEME_ENABLED,
): SchemeName => (lightEnabled && osScheme === 'light' ? 'light' : DEFAULT_SCHEME);
