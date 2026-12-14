/**
 * The native project's one global: the phone is in dark mode.
 *
 * jest-expo reports the OS scheme as `light`. Now that `LIGHT_SCHEME_ENABLED` is on, every themed
 * component would therefore draw in light, and the tests that assert dark values (the ones written
 * against the shipped palette) would fail, or worse pass while looking at the wrong scheme. So the
 * default is pinned to dark, and a test that means light says so itself: through
 * `ThemeOverrideProvider`, or by changing what this mock returns (`useTheme.test.tsx` does).
 */
/* global jest */
jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({
  __esModule: true,
  default: jest.fn(() => 'dark'),
}));
