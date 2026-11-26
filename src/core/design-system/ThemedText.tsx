/**
 * `ArenaText` in the colours of the current scheme, for the redesigned components.
 *
 * Temporary and on purpose greppable: `ArenaText` still resolves its tones from the old static
 * `color`, and switching it would recolour every screen that has not been redrawn yet. When the
 * last screen has moved, `ArenaText` reads the scheme itself and this file is deleted
 * (docs/redesign/CHECKPOINT_8.md, step 3).
 */

import { ArenaText, type ArenaTextProps } from './ArenaText';
import { toneColor, type ThemeTone } from './themeTone';
import { useTheme } from './useTheme';

export type ThemedTextProps = Omit<ArenaTextProps, 'tone'> & { tone?: ThemeTone };

export function ThemedText({ tone = 'body', style, ...rest }: ThemedTextProps) {
  const { color } = useTheme();
  return <ArenaText {...rest} style={[{ color: toneColor(color, tone) }, style]} />;
}
