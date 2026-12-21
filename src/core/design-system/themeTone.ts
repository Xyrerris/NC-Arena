import type { ColorScheme } from './themes';

/** A colour of the scheme by role: the redesigned components never take a raw colour. */
export type ThemeTone =
  | keyof ColorScheme['text']
  | 'accent'
  | 'negative'
  | 'warning'
  | 'info'
  | 'success'
  | 'onAccent'
  | 'disabled';

export const toneColor = (color: ColorScheme, tone: ThemeTone): string => {
  switch (tone) {
    case 'primary':
    case 'strong':
    case 'body':
    case 'muted':
    case 'subtle':
      return color.text[tone];
    default:
      return color[tone];
  }
};
