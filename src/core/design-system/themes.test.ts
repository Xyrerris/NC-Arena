/**
 * The contrast table of docs/redesign/CHECKPOINT_5.md §1 as arithmetic, for both schemes.
 * An edit to `themes.ts` that drops a pair below its floor fails here, not in review.
 */

import {
  colorSchemes,
  DEFAULT_SCHEME,
  LIGHT_SCHEME_ENABLED,
  resolveScheme,
  type ColorScheme,
} from './themes';

type Rgb = readonly [number, number, number];

const channel = (value: number): number => {
  const c = value / 255;
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
};
const luminance = ([r, g, b]: Rgb): number =>
  0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);

const parseHex = (hex: string): Rgb => [
  parseInt(hex.slice(1, 3), 16),
  parseInt(hex.slice(3, 5), 16),
  parseInt(hex.slice(5, 7), 16),
];

const parse = (value: string): { rgb: Rgb; alpha: number } => {
  if (value.startsWith('#')) return { rgb: parseHex(value), alpha: 1 };
  const [r = 0, g = 0, b = 0, a = 1] = value
    .replace(/rgba?[(]|[)]/g, '')
    .split(',')
    .map((part) => Number(part.trim()));
  return { rgb: [r, g, b], alpha: a };
};

const composite = (fg: Rgb, bg: Rgb, alpha: number): Rgb => [
  fg[0] * alpha + bg[0] * (1 - alpha),
  fg[1] * alpha + bg[1] * (1 - alpha),
  fg[2] * alpha + bg[2] * (1 - alpha),
];

/** Contrast of `fg` painted on `bg`; either may carry alpha (`bg` is composited on `under`). */
const ratio = (fg: string, bg: string, under?: string): number => {
  const base = under ? parseHex(under) : ([0, 0, 0] as Rgb);
  const b = parse(bg);
  const back = b.alpha === 1 ? b.rgb : composite(b.rgb, base, b.alpha);
  const f = parse(fg);
  const front = composite(f.rgb, back, f.alpha);
  const [hi, lo] = [luminance(front), luminance(back)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
};

const layers = (s: ColorScheme) =>
  ({ background: s.background, surface: s.surface, raised: s.raised }) as const;

describe.each(Object.entries(colorSchemes))('%s scheme', (_name, scheme) => {
  describe('text tiers clear AA (4.5:1) on every layer', () => {
    for (const [tier, value] of Object.entries(scheme.text)) {
      for (const [layer, bg] of Object.entries(layers(scheme))) {
        it(`${tier} on ${layer}`, () => {
          expect(ratio(value, bg)).toBeGreaterThanOrEqual(4.5);
        });
      }
    }
  });

  describe('coloured text and the filled action', () => {
    for (const key of ['accent', 'negative', 'warning', 'info'] as const) {
      for (const [layer, bg] of Object.entries(layers(scheme))) {
        // warning and info are not used on `raised` (CHECKPOINT_5 table); the others are.
        if ((key === 'warning' || key === 'info') && layer === 'raised') continue;
        it(`${key} as text on ${layer}`, () => {
          expect(ratio(scheme[key], bg)).toBeGreaterThanOrEqual(4.5);
        });
      }
    }

    it('onAccent on accent (button label)', () => {
      expect(ratio(scheme.onAccent, scheme.accent)).toBeGreaterThanOrEqual(4.5);
    });

    it('onAccent on accentBright (pressed)', () => {
      expect(ratio(scheme.onAccent, scheme.accentBright)).toBeGreaterThanOrEqual(4.5);
    });

    it('success is the brand hue, on purpose', () => {
      expect(scheme.success).toBe(scheme.accent);
    });
  });

  describe('control boundaries and the selected state', () => {
    it('border against the background is at least 3:1 (WCAG 1.4.11)', () => {
      expect(ratio(scheme.border, scheme.background, scheme.background)).toBeGreaterThanOrEqual(3);
    });

    it('a selected chip or row carries primary text on accentWash, at AA', () => {
      expect(
        ratio(scheme.text.primary, scheme.accentWash, scheme.background),
      ).toBeGreaterThanOrEqual(4.5);
    });

    it('the accent glyph on accentWash clears the 3:1 graphical floor', () => {
      expect(ratio(scheme.accent, scheme.accentWash, scheme.background)).toBeGreaterThanOrEqual(3);
    });
  });

  describe('decorative tokens stay out of the text group', () => {
    it('divider and fill are sub-AA by design', () => {
      for (const value of [scheme.divider, scheme.fill]) {
        expect(ratio(value, scheme.background, scheme.background)).toBeLessThan(4.5);
      }
    });
  });
});

describe('light scheme: the documented exceptions', () => {
  const s = colorSchemes.light;

  it('accent text on accentWash is below AA, which is why it is never drawn', () => {
    // CHECKPOINT_5 §1: 3.72 / 4.04. If this starts passing, the rule can be relaxed on purpose.
    expect(ratio(s.accent, s.accentWash, s.background)).toBeLessThan(4.5);
  });

  it('muted text on fill is below AA on the background, which is why it is never drawn', () => {
    expect(ratio(s.text.muted, s.fill, s.background)).toBeLessThan(4.5);
  });

  it('light collapses subtle onto muted (a fifth tier would sit under 4.5:1)', () => {
    expect(s.text.subtle).toBe(s.text.muted);
  });
});

describe('the tightest cells of the CHECKPOINT_5 table, pinned', () => {
  const dark = colorSchemes.dark;
  const light = colorSchemes.light;

  it('light accent on background 4.61, muted on background 4.78, onAccent on accent 5.03', () => {
    expect(ratio(light.accent, light.background)).toBeCloseTo(4.61, 1);
    expect(ratio(light.text.muted, light.background)).toBeCloseTo(4.78, 1);
    expect(ratio(light.onAccent, light.accent)).toBeCloseTo(5.03, 1);
  });

  it('dark subtle on raised 4.76, accent on raised 8.94', () => {
    expect(ratio(dark.text.subtle, dark.raised)).toBeCloseTo(4.76, 1);
    expect(ratio(dark.accent, dark.raised)).toBeCloseTo(8.94, 1);
  });

  it('fields sit in sheets too: border is 3:1 on surface and raised, in both schemes', () => {
    for (const s of [dark, light]) {
      expect(ratio(s.border, s.surface, s.surface)).toBeGreaterThanOrEqual(3);
      expect(ratio(s.border, s.raised, s.raised)).toBeGreaterThanOrEqual(3);
    }
  });
});

describe('resolveScheme', () => {
  it('ships with the light scheme ON, so the OS decides', () => {
    expect(LIGHT_SCHEME_ENABLED).toBe(true);
    expect(resolveScheme('light')).toBe('light');
    expect(resolveScheme('dark')).toBe('dark');
  });

  it('with the switch off, dark whatever the OS says', () => {
    expect(resolveScheme('light', false)).toBe('dark');
  });

  it('once enabled, follows the OS for light and falls back to dark for anything else', () => {
    expect(resolveScheme('light', true)).toBe('light');
    expect(resolveScheme('dark', true)).toBe('dark');
    expect(resolveScheme(null, true)).toBe(DEFAULT_SCHEME);
    expect(resolveScheme(undefined, true)).toBe(DEFAULT_SCHEME);
    expect(resolveScheme('unspecified', true)).toBe(DEFAULT_SCHEME);
  });
});
