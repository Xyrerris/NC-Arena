/**
 * The components of the redesign. jest-expo runs at fontScale 2, which is the stacked layout;
 * the 1x branches are reached by mocking `useWindowDimensions`.
 */

import { act, fireEvent, render, screen } from '@testing-library/react-native';
import * as ReactNative from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';

import { AppBar } from './AppBar';
import { ArenaText } from './ArenaText';
import { BottomBar } from './BottomBar';
import { Dialog } from './Dialog';
import { Icon } from './Icon';
import { IconButton } from './IconButton';
import { glyphs, type IconName } from './icons';
import { InsetGroup } from './InsetGroup';
import { ListRow } from './ListRow';
import { Sheet } from './Sheet';
import { EmptyState, ErrorState, LoadingState } from './StateViews';
import { ThemedButton } from './ThemedButton';
import { ThemedText } from './ThemedText';
import { colorSchemes } from './themes';
import { Toast, TOAST_DURATION_MS } from './Toast';
import { layout } from './tokens';
import { ThemeOverrideProvider } from './useTheme';

const flatten = (style: unknown): Record<string, unknown> =>
  Object.assign({}, ...[style].flat(Infinity).filter(Boolean)) as Record<string, unknown>;

const styleOf = (testID: string) =>
  flatten(screen.getByTestId(testID, { includeHiddenElements: true }).props.style);

// The module react-native's getter reads: spying on the index export does not reach components.
const atFontScale = (fontScale: number) =>
  jest
    .spyOn(
      jest.requireActual<{ default: typeof ReactNative.useWindowDimensions }>(
        'react-native/Libraries/Utilities/useWindowDimensions',
      ),
      'default',
    )
    .mockReturnValue({ width: 360, height: 740, scale: 3, fontScale });

afterEach(() => {
  jest.restoreAllMocks();
});

describe('ThemedText', () => {
  it('takes its colour from the scheme, and from the forced one where there is one', async () => {
    await render(
      <>
        <ThemedText tone="primary">dark</ThemedText>
        <ThemeOverrideProvider value="light">
          <ThemedText tone="warning">light</ThemedText>
        </ThemeOverrideProvider>
      </>,
    );
    expect(flatten(screen.getByText('dark').props.style).color).toBe(
      colorSchemes.dark.text.primary,
    );
    expect(flatten(screen.getByText('light').props.style).color).toBe(colorSchemes.light.warning);
  });
});

describe('Icon', () => {
  it('draws every glyph', async () => {
    const names = Object.keys(glyphs) as IconName[];
    await render(
      <>
        {names.map((name) => (
          <Icon key={name} name={name} testID={`icon-${name}`} />
        ))}
      </>,
    );
    for (const name of names) {
      expect(screen.getByTestId(`icon-${name}`, { includeHiddenElements: true })).toBeTruthy();
    }
  });
});

describe('IconButton', () => {
  it('is a labelled 48 dp button', async () => {
    const onPress = jest.fn();
    await render(
      <IconButton testID="add" icon="plus" accessibilityLabel="New player" onPress={onPress} />,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'New player' }));
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(styleOf('add')).toMatchObject({
      width: layout.minTouchTarget,
      height: layout.minTouchTarget,
    });
  });

  it('does nothing while disabled', async () => {
    const onPress = jest.fn();
    await render(<IconButton icon="plus" accessibilityLabel="Add" onPress={onPress} disabled />);
    await fireEvent.press(screen.getByRole('button', { name: 'Add' }));
    expect(onPress).not.toHaveBeenCalled();
  });
});

describe('ThemedButton', () => {
  it('announces and honours disabled', async () => {
    const onPress = jest.fn();
    await render(<ThemedButton label="Buy" onPress={onPress} disabled />);
    const button = screen.getByRole('button', { name: 'Buy' });
    expect(button.props.accessibilityState).toMatchObject({ disabled: true });
    await fireEvent.press(button);
    expect(onPress).not.toHaveBeenCalled();
  });
});

describe('ThemedButton while busy', () => {
  it('announces it and blocks the press', async () => {
    const onPress = jest.fn();
    await render(<ThemedButton label="Save" onPress={onPress} busy />);
    const button = screen.getByRole('button', { name: 'Save' });
    expect(button.props.accessibilityState).toMatchObject({ busy: true, disabled: true });
    await fireEvent.press(button);
    expect(onPress).not.toHaveBeenCalled();
  });
});

describe('ListRow', () => {
  const row = (
    <ListRow
      testID="row"
      title="Valkros"
      subtitle="Level 70"
      leading={<ArenaText>1</ArenaText>}
      trailing={<ArenaText>3,084,221</ArenaText>}
    />
  );

  it('sizes the leading cell from the text at 1x', async () => {
    atFontScale(1);
    await render(row);
    expect(styleOf('row-leading').width).toBe(42);
    expect(styleOf('row-trailing').alignItems).toBe('flex-end');
  });

  it('stacks the trailing block and widens the leading cell at large font scales', async () => {
    atFontScale(2);
    await render(row);
    expect(styleOf('row-leading').width).toBe(84);
    expect(styleOf('row-trailing').flexDirection).toBe('row');
    expect(screen.getByText('3,084,221')).toBeTruthy();
  });

  it('is a selectable button only when it can be pressed', async () => {
    const onPress = jest.fn();
    await render(<ListRow title="Krios" selected onPress={onPress} />);
    const button = screen.getByRole('button');
    expect(button.props.accessibilityState).toMatchObject({ selected: true });
    await fireEvent.press(button);
    expect(onPress).toHaveBeenCalled();
  });
});

describe('InsetGroup', () => {
  it('sits on surface, or on raised inside a sheet', async () => {
    await render(
      <>
        <InsetGroup testID="screen-group">{null}</InsetGroup>
        <InsetGroup testID="sheet-group" inSheet>
          {null}
        </InsetGroup>
      </>,
    );
    expect(styleOf('screen-group').backgroundColor).toBe(colorSchemes.dark.surface);
    expect(styleOf('sheet-group').backgroundColor).toBe(colorSchemes.dark.raised);
  });
});

describe('AppBar', () => {
  const bar = (
    <AppBar
      title="Arena"
      season="Season 14"
      actions={[{ icon: 'person', accessibilityLabel: 'You', onPress: jest.fn() }]}
    />
  );

  it('shows the season beside the title at 1x', async () => {
    atFontScale(1);
    await render(bar);
    expect(screen.getByRole('header', { name: 'Arena' })).toBeTruthy();
    expect(screen.getByText('Season 14')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'You' })).toBeTruthy();
  });

  it('leaves the season to the list at large font scales', async () => {
    atFontScale(2);
    await render(bar);
    expect(screen.queryByText('Season 14')).toBeNull();
  });

  it('offers back on a sub-page', async () => {
    const onPress = jest.fn();
    await render(<AppBar title="Wallet" back={{ accessibilityLabel: 'Back', onPress }} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Back' }));
    expect(onPress).toHaveBeenCalled();
  });
});

describe('BottomBar', () => {
  const items = [
    { key: 'arena', label: 'Arena', icon: 'trophy' },
    { key: 'upgrade', label: 'Upgrade', icon: 'up' },
  ] as const;

  const bar = (onSelect: (key: string) => void) => (
    <BottomBar items={items} selected="arena" onSelect={onSelect} accessibilityLabel="Sections" />
  );

  it('marks the selected tab and reports the pressed one', async () => {
    const onSelect = jest.fn();
    await render(bar(onSelect));
    expect(screen.getByRole('tab', { name: 'Arena' }).props.accessibilityState).toMatchObject({
      selected: true,
    });
    await fireEvent.press(screen.getByRole('tab', { name: 'Upgrade' }));
    expect(onSelect).toHaveBeenCalledWith('upgrade');
  });

  it('runs its surface under the system navigation bar', async () => {
    await render(
      <SafeAreaInsetsContext.Provider value={{ top: 24, bottom: 16, left: 0, right: 0 }}>
        <BottomBar
          testID="bar"
          items={items}
          selected="arena"
          onSelect={jest.fn()}
          accessibilityLabel="Sections"
        />
      </SafeAreaInsetsContext.Provider>,
    );
    expect(flatten(screen.getByTestId('bar').props.style).paddingBottom).toBe(16);
  });

  it('is gone while the keyboard is open and back when it closes', async () => {
    const listeners = new Map<string, () => void>();
    jest.spyOn(ReactNative.Keyboard, 'addListener').mockImplementation((event, listener) => {
      listeners.set(event, listener as () => void);
      return { remove: jest.fn() } as unknown as ReactNative.EmitterSubscription;
    });
    await render(bar(jest.fn()));
    await act(async () => listeners.get('keyboardDidShow')?.());
    expect(screen.queryByRole('tab', { name: 'Arena' })).toBeNull();
    await act(async () => listeners.get('keyboardDidHide')?.());
    expect(screen.getByRole('tab', { name: 'Arena' })).toBeTruthy();
  });
});

describe('Sheet', () => {
  it('closes from its header and from the scrim when it has no footer', async () => {
    const onClose = jest.fn();
    await render(
      <Sheet testID="sheet" title="Offer" close={{ label: 'Close' }} onClose={onClose}>
        <ArenaText>body</ArenaText>
      </Sheet>,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Close' }));
    await fireEvent.press(screen.getByTestId('sheet-scrim', { includeHiddenElements: true }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  const pinned = (
    <Sheet testID="sheet" title="Buy" footer={<ArenaText>pay</ArenaText>} onClose={jest.fn()}>
      <ArenaText>body</ArenaText>
    </Sheet>
  );

  it('rules off the pinned footer and caps the title at large font scales', async () => {
    atFontScale(2);
    await render(pinned);
    expect(styleOf('sheet-footer').borderTopWidth).toBe(1);
    expect(screen.getByText('Buy').props.maxFontSizeMultiplier).toBe(1.3);
  });

  it('draws no rule at 1x', async () => {
    atFontScale(1);
    await render(pinned);
    expect(styleOf('sheet-footer').borderTopWidth).toBeUndefined();
  });
});

describe('Dialog', () => {
  it('offers both answers and paints a destructive one as negative text', async () => {
    const cancel = jest.fn();
    const confirm = jest.fn();
    await render(
      <Dialog
        title="Remove this player?"
        message="This cannot be undone."
        cancel={{ label: 'Keep', onPress: cancel }}
        confirm={{ label: 'Remove', onPress: confirm, destructive: true }}
      />,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Remove' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Keep' }));
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(cancel).toHaveBeenCalledTimes(1);
    expect(flatten(screen.getByText('Remove').props.style).color).toBe(colorSchemes.dark.negative);
  });
});

describe('Toast', () => {
  afterEach(() => jest.useRealTimers());

  it('leaves after four seconds, however often its parent re-renders', async () => {
    jest.useFakeTimers();
    const first = jest.fn();
    const second = jest.fn();
    const view = await render(<Toast message="Saved" onDismiss={first} />);
    await act(async () => jest.advanceTimersByTime(TOAST_DURATION_MS - 1000));
    await view.rerender(<Toast message="Saved" onDismiss={second} />);
    await act(async () => jest.advanceTimersByTime(1000));
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
  });
});

describe('state views', () => {
  it('shows an empty state with its action', async () => {
    const onPress = jest.fn();
    await render(
      <EmptyState
        icon="users"
        title="No players yet"
        message="Add one."
        action={{ label: 'New player', onPress, primary: true }}
      />,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'New player' }));
    expect(onPress).toHaveBeenCalled();
  });

  it('shows a failure with a retry', async () => {
    const onPress = jest.fn();
    await render(
      <ErrorState
        title="The ladder could not be read"
        message="Could not reach the server."
        retry={{ label: 'Try again', onPress }}
      />,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    expect(onPress).toHaveBeenCalled();
  });

  it('says what is loading, once', async () => {
    await render(<LoadingState testID="loading" accessibilityLabel="Reading" rows={3} />);
    expect(screen.getByRole('progressbar', { name: 'Reading' })).toBeTruthy();
    expect(screen.getAllByTestId('loading-row', { includeHiddenElements: true })).toHaveLength(3);
  });
});
