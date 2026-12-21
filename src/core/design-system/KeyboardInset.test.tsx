import { render, screen } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { Platform, Text } from 'react-native';

import { KEYBOARD_INSET_BEHAVIOR, KeyboardInset } from './KeyboardInset';

// The real component reads its behaviour inside; this stand-in shows it on the screen instead.
jest.mock('react-native/Libraries/Components/Keyboard/KeyboardAvoidingView', () => {
  const { createElement } = jest.requireActual<typeof import('react')>('react');
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    __esModule: true,
    default: ({ behavior, children }: { behavior?: string; children?: ReactNode }) =>
      createElement(View, { testID: 'keyboard-avoiding', accessibilityHint: behavior }, children),
  };
});

describe('KeyboardInset', () => {
  // The step that fixed the pinned bar hiding behind a docked keyboard: with edge to edge the
  // Android window does not shrink, so `undefined` here means nothing makes room at all.
  it.each(['ios', 'android'] as const)('pads for the keyboard on %s', async (os) => {
    jest.replaceProperty(Platform, 'OS', os);
    await render(
      <KeyboardInset>
        <Text>body</Text>
      </KeyboardInset>,
    );
    expect(screen.getByTestId('keyboard-avoiding').props.accessibilityHint).toBe('padding');
    expect(screen.getByText('body')).toBeTruthy();
  });

  it('names the behaviour once, for every screen with a field', () => {
    expect(KEYBOARD_INSET_BEHAVIOR).toBe('padding');
  });
});
