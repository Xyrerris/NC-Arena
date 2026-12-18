/**
 * One glyph, drawn with `react-native-svg`. There is no `currentColor` here, so the colour is a
 * scheme tone. An icon is decoration: whatever it means is said by the text or label beside it.
 */

import { useWindowDimensions } from 'react-native';
import Svg from 'react-native-svg';

import { glyphScale } from './fontScaleRules';
import { glyphs, type IconName } from './icons';
import { toneColor, type ThemeTone } from './themeTone';
import { useTheme } from './useTheme';

/** The approved mockup's size and stroke (CHECKPOINT_5 said 24; the later mockup wins). */
export const ICON_SIZE = 22;
export const ICON_STROKE = 1.75;

export interface IconProps {
  name: IconName;
  tone?: ThemeTone;
  size?: number;
  strokeWidth?: number;
  testID?: string;
}

export function Icon({
  name,
  tone = 'primary',
  size = ICON_SIZE,
  strokeWidth = ICON_STROKE,
  testID,
}: IconProps) {
  const { color } = useTheme();
  const { fontScale } = useWindowDimensions();
  const px = size * glyphScale(fontScale);
  return (
    <Svg
      accessibilityElementsHidden
      fill="none"
      height={px}
      importantForAccessibility="no-hide-descendants"
      stroke={toneColor(color, tone)}
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={strokeWidth}
      testID={testID}
      viewBox="0 0 24 24"
      width={px}
    >
      {glyphs[name]}
    </Svg>
  );
}
