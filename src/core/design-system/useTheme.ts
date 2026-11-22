import { useColorScheme } from 'react-native';

import { colorSchemes, resolveScheme, type ColorScheme, type SchemeName } from './themes';

export interface Theme {
  name: SchemeName;
  color: ColorScheme;
}

/** One object per scheme, built once: a hook that returned a fresh object would churn every memo. */
const THEMES: Record<SchemeName, Theme> = {
  dark: { name: 'dark', color: colorSchemes.dark },
  light: { name: 'light', color: colorSchemes.light },
};

/**
 * The scheme the OS asks for (CHECKPOINT_5 §1: no in-app switch in this pass), dark when it does
 * not say or while `LIGHT_SCHEME_ENABLED` is off. Components read colour from here, never from the
 * static `color` in `tokens.ts`, which is the deprecated alias of the old dark palette and goes
 * when the last screen has moved.
 */
export function useTheme(): Theme {
  return THEMES[resolveScheme(useColorScheme())];
}
