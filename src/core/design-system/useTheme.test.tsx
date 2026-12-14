import { renderHook } from '@testing-library/react-native';

import { colorSchemes } from './themes';
import { useTheme } from './useTheme';

// `jest.setup.native.js` replaces this with a mock that answers `dark`; a test that means another
// OS scheme changes the answer here.
const osScheme = jest.requireMock('react-native/Libraries/Utilities/useColorScheme')
  .default as jest.Mock;

describe('useTheme', () => {
  afterEach(() => osScheme.mockImplementation(() => 'dark'));

  it('follows the OS: light when it asks for light', async () => {
    osScheme.mockImplementation(() => 'light');
    const { result } = await renderHook(() => useTheme());
    expect(result.current.name).toBe('light');
    expect(result.current.color).toBe(colorSchemes.light);
  });

  it('is dark when the OS asks for dark, or does not say', async () => {
    osScheme.mockImplementation(() => 'dark');
    const asked = await renderHook(() => useTheme());
    expect(asked.result.current.name).toBe('dark');

    osScheme.mockImplementation(() => 'unspecified');
    const silent = await renderHook(() => useTheme());
    expect(silent.result.current.name).toBe('dark');
  });

  it('is dark by default under test, so the tests of the shipped palette mean dark', async () => {
    const { result } = await renderHook(() => useTheme());
    expect(result.current.name).toBe('dark');
  });

  it('returns the same object on every render, so memoised styles do not churn', async () => {
    const { result, rerender } = await renderHook(() => useTheme());
    const first = result.current;
    await rerender({});
    expect(result.current).toBe(first);
  });
});
