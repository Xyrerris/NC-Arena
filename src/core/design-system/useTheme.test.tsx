import { renderHook } from '@testing-library/react-native';
import * as ReactNative from 'react-native';

import { colorSchemes } from './themes';
import { useTheme } from './useTheme';

describe('useTheme', () => {
  afterEach(() => jest.restoreAllMocks());

  it('is dark while the light scheme is off, whatever the OS says', async () => {
    jest.spyOn(ReactNative, 'useColorScheme').mockReturnValue('light');
    const { result } = await renderHook(() => useTheme());
    expect(result.current.name).toBe('dark');
    expect(result.current.color).toBe(colorSchemes.dark);
  });

  it('returns the same object on every render, so memoised styles do not churn', async () => {
    const { result, rerender } = await renderHook(() => useTheme());
    const first = result.current;
    await rerender({});
    expect(result.current).toBe(first);
  });
});
