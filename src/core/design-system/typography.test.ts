/**
 * The type scale, in the fast Jest project. `typography.ts` imports nothing, so none of
 * this needs a renderer — which is the reason the asset `require` map was split out into
 * `fontAssets.ts`.
 */

import { fontAssetName, lineHeightFor, REQUIRED_FONT_ASSETS, typeScale } from './typography';

describe('lineHeightFor', () => {
  it('gives the 100 % value, because React Native scales lineHeight itself (§2.5)', () => {
    expect(lineHeightFor(typeScale.body)).toBe(23);
    expect(lineHeightFor(typeScale.bodySmall)).toBe(18);
  });

  it('returns nothing where the scale sets no leading, leaving font metrics in charge', () => {
    expect(lineHeightFor(typeScale.titleSmall)).toBeUndefined();
    expect(lineHeightFor(typeScale.numericHero)).toBeUndefined();
  });
});

describe('font asset names', () => {
  it('derives one family per weight, which is how Android resolves custom faces', () => {
    expect(fontAssetName(typeScale.displayLarge)).toBe('Cinzel-Bold');
    expect(fontAssetName(typeScale.body)).toBe('Barlow-Regular');
    expect(fontAssetName(typeScale.numericHero)).toBe('JetBrainsMono-Medium');
  });

  it('has no role below 11 px, which is what clips at 200 % font scale (CHECKPOINT_5 §2)', () => {
    for (const [name, role] of Object.entries(typeScale)) {
      expect({ name, ok: role.fontSize >= 11 }).toEqual({ name, ok: true });
    }
  });

  it('adds the rank numeral on a Cinzel face that is already required', () => {
    expect(typeScale.displayRank).toMatchObject({ role: 'display', fontSize: 20 });
    expect(fontAssetName(typeScale.displayRank)).toBe('Cinzel-Medium');
  });

  it('lists exactly the eight files the type scale needs', () => {
    expect(REQUIRED_FONT_ASSETS).toEqual([
      'Barlow-Bold',
      'Barlow-Medium',
      'Barlow-Regular',
      'Barlow-SemiBold',
      'Cinzel-Bold',
      'Cinzel-Medium',
      'JetBrainsMono-Medium',
      'JetBrainsMono-Regular',
    ]);
  });
});
