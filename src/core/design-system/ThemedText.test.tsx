/**
 * The three decisions ThemedText centralises (ARCHITECTURE.md §2.5, §6). Each is asserted
 * here rather than in each component, because that is the whole reason the primitive exists.
 *
 * `render` is **awaited**: React Native Testing Library 14 returns a promise, and without
 * the await `screen` reports "render has not been called" for a component that rendered
 * perfectly well. Phase 0 configured the jest-expo project and never ran a test through it,
 * so this was found the first time it mattered — see ADR-0007.
 */

import { render, screen } from '@testing-library/react-native';
import { Dimensions } from 'react-native';

import { ThemedText } from './ThemedText';
import { colorSchemes } from './themes';

const styleOf = (testID: string): Record<string, unknown> => {
  const style = screen.getByTestId(testID).props.style as unknown;
  const parts = (Array.isArray(style) ? style.flat(Infinity) : [style]).filter(Boolean);
  return Object.assign({}, ...parts) as Record<string, unknown>;
};

describe('ThemedText', () => {
  it('renders its children', async () => {
    await render(<ThemedText>2.418.904.113</ThemedText>);
    expect(screen.getByText('2.418.904.113')).toBeTruthy();
  });

  it('gives numeric variants tabular figures, so the column cannot jitter', async () => {
    await render(
      <ThemedText testID="numeric" variant="numericSmall">
        2.418.904.113
      </ThemedText>,
    );
    expect(styleOf('numeric').fontVariant).toEqual(['tabular-nums']);
  });

  it('leaves prose alone', async () => {
    await render(
      <ThemedText testID="prose" variant="body">
        Arena
      </ThemedText>,
    );
    expect(styleOf('prose').fontVariant).toBeUndefined();
  });

  it('resolves a tone to a colour of the scheme, never to a raw one', async () => {
    await render(
      <ThemedText testID="subtle" tone="subtle">
        label
      </ThemedText>,
    );
    expect(styleOf('subtle').color).toBe(colorSchemes.dark.text.subtle);
  });

  it('does not cap font scaling by default (ARCHITECTURE.md §2.5)', async () => {
    await render(<ThemedText testID="uncapped">Arena</ThemedText>);
    expect(screen.getByTestId('uncapped').props.maxFontSizeMultiplier).toBeUndefined();
  });

  it('passes a cap through when a call site opts in', async () => {
    await render(
      <ThemedText testID="capped" maxFontSizeMultiplier={1.4}>
        Arena
      </ThemedText>,
    );
    expect(screen.getByTestId('capped').props.maxFontSizeMultiplier).toBe(1.4);
  });

  it('sets a line height only where the scale asks for one', async () => {
    await render(
      <>
        <ThemedText testID="leaded" variant="body">
          copy
        </ThemedText>
        <ThemedText testID="unleaded" variant="titleSmall">
          title
        </ThemedText>
      </>,
    );
    // `body` is 14 px at 1.65 leading. jest-expo runs at fontScale 2, so the unscaled value
    // also pins that the OS setting is left to React Native and not applied a second time.
    expect(Dimensions.get('window').fontScale).toBe(2);
    expect(styleOf('leaded').lineHeight).toBe(23);
    expect(styleOf('unleaded').lineHeight).toBeUndefined();
  });
});

describe('ThemedText, with the OFL faces bundled', () => {
  it('names a per-weight family, because Android ignores fontWeight for custom faces', async () => {
    await render(
      <>
        <ThemedText testID="display" variant="displayLarge">
          Arena
        </ThemedText>
        <ThemedText testID="label" variant="labelSmall">
          Rank
        </ThemedText>
        <ThemedText testID="number" variant="numericHero">
          2.418.904.113
        </ThemedText>
      </>,
    );
    expect(styleOf('display').fontFamily).toBe('Cinzel-Bold');
    expect(styleOf('label').fontFamily).toBe('Barlow-SemiBold');
    expect(styleOf('number').fontFamily).toBe('JetBrainsMono-Medium');
  });

  // Seen on Android: `fontWeight: '700'` beside a custom family drops both Bold faces to Roboto.
  it('sends no fontWeight beside a bundled family, whose name already carries it', async () => {
    await render(
      <>
        <ThemedText testID="bold" variant="displayLarge">
          Arena
        </ThemedText>
        <ThemedText testID="number" variant="numericHero">
          2.418.904.113
        </ThemedText>
      </>,
    );
    expect(styleOf('bold').fontWeight).toBeUndefined();
    expect(styleOf('number').fontWeight).toBeUndefined();
  });
});
