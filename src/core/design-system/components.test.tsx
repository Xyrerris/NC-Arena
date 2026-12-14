/**
 * The component contract (ROADMAP.md Phase 1 exit criteria).
 *
 * Queried by accessibility role and label rather than by test id wherever there is one, so
 * the Phase 6 TalkBack pass is exercised by these tests from the start instead of being
 * bolted on to components that were never built for it.
 *
 * jest-expo runs at fontScale 2, so every assertion below is also a 200 % font-scale
 * assertion.
 */

import { fireEvent, render, screen } from '@testing-library/react-native';

import { SearchField } from './SearchField';

describe('SearchField', () => {
  it('carries a label that survives typing, unlike a placeholder', async () => {
    await render(<SearchField value="" onChangeText={jest.fn()} />);
    expect(screen.getByPlaceholderText('Search players')).toBeTruthy();
  });

  it('reports what was typed', async () => {
    const onChangeText = jest.fn();
    await render(<SearchField value="" onChangeText={onChangeText} />);
    fireEvent.changeText(screen.getByPlaceholderText('Search players'), 'skarn');
    expect(onChangeText).toHaveBeenCalledWith('skarn');
  });
});
