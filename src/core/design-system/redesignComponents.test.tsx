/**
 * The components of the redesign. jest-expo runs at fontScale 2, which is the stacked layout;
 * the 1x branches are reached by mocking `useWindowDimensions`.
 */

import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react-native';
import * as ReactNative from 'react-native';
import { Pressable, View } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';

import { AppBar } from './AppBar';
import { BottomBar } from './BottomBar';
import { CompareLine } from './CompareLine';
import { CountStepper } from './CountStepper';
import { NavRow } from './NavRow';
import { PinnedBar } from './PinnedBar';
import { PushedPage, PushedScreen, PushedScroll } from './PushedScreen';
import { StatLine } from './StatLine';
import { Catalogue } from './Catalogue';
import { Dialog } from './Dialog';
import { FilterChip } from './FilterChip';
import { Icon } from './Icon';
import { IconButton } from './IconButton';
import { glyphs, type IconName } from './icons';
import { InsetGroup } from './InsetGroup';
import { ListRow } from './ListRow';
import { Meter } from './Meter';
import { Notice } from './Notice';
import { RecordText } from './RecordText';
import { SearchInput } from './SearchInput';
import { SelectableRow } from './SelectableRow';
import { SelectedBlock } from './SelectedBlock';
import { BootFailure } from './BootFailure';
import { SelectionBar } from './SelectionBar';
import { SelectToggle } from './SelectToggle';
import { PageSection } from './PageSection';
import { Sheet, SheetActions, SheetFooter } from './Sheet';
import { EmptyState, ErrorState, LoadingState } from './StateViews';
import { StatusLine } from './StatusLine';
import { ThemedButton } from './ThemedButton';
import { ThemedField } from './ThemedField';
import { ThemedText } from './ThemedText';
import { colorSchemes } from './themes';
import { Toast, TOAST_DURATION_MS } from './Toast';
import { stacksAt } from './fontScaleRules';
import { layout } from './tokens';
import { UnderlineTabs } from './UnderlineTabs';
import { ThemeOverrideProvider } from './useTheme';
import { useToast } from './useToast';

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

describe('the 48 dp touch minimum (defect 9)', () => {
  const minimum = layout.minTouchTarget;

  it.each(['primary', 'secondary', 'quiet', 'text', 'danger'] as const)(
    'holds for a %s ThemedButton, both ways',
    async (variant) => {
      await render(<ThemedButton testID="btn" label="+" variant={variant} onPress={jest.fn()} />);
      expect(styleOf('btn')).toMatchObject({ minHeight: minimum, minWidth: minimum });
    },
  );

  it.each([
    ['FilterChip', FilterChip],
    ['SelectToggle', SelectToggle],
  ])('holds for a %s, both ways', async (_name, Control) => {
    await render(
      <Control
        testID="control"
        label="+"
        accessibilityLabel="Add"
        selected={false}
        onPress={jest.fn()}
      />,
    );
    expect(styleOf('control')).toMatchObject({ minHeight: minimum, minWidth: minimum });
  });

  it('holds for the search input', async () => {
    await render(<SearchInput testID="search" value="" onChangeText={jest.fn()} />);
    expect(styleOf('search').minHeight).toBe(minimum);
  });

  it('keeps an explicit accessible name where the label is not a sentence', async () => {
    await render(
      <ThemedButton label="Edit" accessibilityLabel="Edit this player" onPress={jest.fn()} />,
    );
    expect(screen.getByRole('button', { name: 'Edit this player' })).toBeTruthy();
  });
});

describe('ListRow', () => {
  const row = (
    <ListRow
      testID="row"
      title="Valkros"
      subtitle="Level 70"
      leading={<ThemedText>1</ThemedText>}
      trailing={<ThemedText>3,084,221</ThemedText>}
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

  it('stacks sooner on a narrow screen, where a name would break inside its word', async () => {
    atFontScale(1.45); // the window is 360 dp wide
    await render(row);
    expect(styleOf('row-trailing').flexDirection).toBe('row');
    atFontScale(1.25);
    await render(row);
    expect(styleOf('row-trailing').alignItems).toBe('flex-end');
  });

  it('keeps the trailing block beside the text at 1.45x on a wide window', () => {
    expect(stacksAt(1.45, 360)).toBe(true);
    expect(stacksAt(1.45, 411)).toBe(false);
    expect(stacksAt(1.25, 360)).toBe(false);
    expect(stacksAt(1.5, 411)).toBe(true);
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

describe('NavRow', () => {
  it.each([1, 2])('says what it opens and where that stands, at %s×', async (scale) => {
    atFontScale(scale);
    const onPress = jest.fn();
    await render(<NavRow title="Roster backup" summary="No players yet" onPress={onPress} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Roster backup. No players yet' }));
    expect(onPress).toHaveBeenCalled();
    // The chevron alone.
    expect(glyphCount()).toBe(1);
  });

  it('draws an alert beside what needs attention', async () => {
    await render(<NavRow title="Wallet" summary="ON" alert onPress={jest.fn()} />);

    expect(glyphCount()).toBe(2);
  });
});

describe('PinnedBar', () => {
  const bar = (
    <SafeAreaInsetsContext.Provider value={{ top: 24, bottom: 16, left: 0, right: 0 }}>
      <PinnedBar testID="pinned">
        <ThemedButton label="Save" onPress={() => undefined} />
      </PinnedBar>
    </SafeAreaInsetsContext.Provider>
  );

  it('lets its action hug the label below the stacking scale', async () => {
    atFontScale(1);
    await render(bar);
    expect(styleOf('pinned').alignItems).toBe('flex-start');
    expect(styleOf('pinned').borderTopWidth).toBeUndefined();
    // Clear of the navigation bar while the keyboard is away.
    expect(styleOf('pinned').paddingBottom).toBe(28);
  });

  it('drops the navigation inset only for a keyboard that takes height', async () => {
    atFontScale(1);
    const heard: Record<string, (event: unknown) => void> = {};
    jest.spyOn(ReactNative.Keyboard, 'addListener').mockImplementation((name, listener) => {
      heard[name] = listener as (event: unknown) => void;
      return { remove: () => undefined } as ReturnType<typeof ReactNative.Keyboard.addListener>;
    });
    await render(bar);

    // A floating keyboard covers no edge.
    await act(async () => heard.keyboardDidShow?.({ endCoordinates: { height: 0 } }));
    expect(styleOf('pinned').paddingBottom).toBe(28);

    await act(async () => heard.keyboardDidShow?.({ endCoordinates: { height: 300 } }));
    expect(styleOf('pinned').paddingBottom).toBe(12);

    await act(async () => heard.keyboardDidHide?.({}));
    expect(styleOf('pinned').paddingBottom).toBe(28);
  });

  it('is ruled off, with the action across the width, from it', async () => {
    atFontScale(1.5);
    await render(bar);
    expect(styleOf('pinned').borderTopWidth).toBe(1);
    expect(styleOf('pinned').alignItems).toBeUndefined();
  });
});

describe('AppBar', () => {
  it('takes a worded way out at its start and a worded action at its end', async () => {
    await render(
      <AppBar
        leading={<ThemedButton label="Cancel" variant="quiet" onPress={() => undefined} />}
        trailing={<ThemedButton label="Not you?" variant="quiet" onPress={() => undefined} />}
      />,
    );
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Not you?' })).toBeTruthy();
  });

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
        <ThemedText>body</ThemedText>
      </Sheet>,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Close' }));
    await fireEvent.press(screen.getByTestId('sheet-scrim', { includeHiddenElements: true }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  const pinned = (
    <Sheet testID="sheet" title="Buy" footer={<ThemedText>pay</ThemedText>} onClose={jest.fn()}>
      <ThemedText>body</ThemedText>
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

  describe('a footer pinned from inside the body (SheetFooter)', () => {
    const body = (withFooter: boolean) => (
      <Sheet testID="sheet" title="Before buying" close={{ label: 'Close' }} onClose={jest.fn()}>
        <ThemedText>card</ThemedText>
        {withFooter ? (
          <SheetFooter>
            <ThemedText testID="pinned-action">pay</ThemedText>
          </SheetFooter>
        ) : null}
      </Sheet>
    );

    it.each([1, 2] as const)(
      'puts the action in the footer and drops the header Close while it is there, at %sx',
      async (scale) => {
        atFontScale(scale);
        await render(body(false));
        expect(screen.getByRole('button', { name: 'Close' })).toBeTruthy();
        expect(screen.queryByTestId('sheet-footer')).toBeNull();

        await screen.rerender(body(true));
        const footer = screen.getByTestId('sheet-footer');
        expect(within(footer).getByTestId('pinned-action')).toBeTruthy();
        expect(screen.queryByRole('button', { name: 'Close' })).toBeNull();

        await screen.rerender(body(false));
        expect(screen.queryByTestId('sheet-footer')).toBeNull();
        expect(screen.getByRole('button', { name: 'Close' })).toBeTruthy();
      },
    );

    const actions = (
      <Sheet testID="sheet" title="Before buying" close={{ label: 'Close' }} onClose={jest.fn()}>
        <ThemedText>card</ThemedText>
        <SheetFooter>
          <SheetActions
            primary={<ThemedButton label="Buy for real (3 NCG)" onPress={jest.fn()} />}
            way={<ThemedButton label="Back" variant="quiet" onPress={jest.fn()} />}
          />
        </SheetFooter>
      </Sheet>
    );

    it('sets the pair side by side and centred at 1x, the filled action hugging its label', async () => {
      atFontScale(1);
      await render(actions);
      expect(styleOf('sheet-actions')).toMatchObject({
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'center',
      });
      expect(screen.queryByTestId('sheet-actions-primary')).toBeNull();
    });

    it('gives the filled action the whole width at 2x, the way out under it', async () => {
      atFontScale(2);
      await render(actions);
      expect(styleOf('sheet-actions-primary').width).toBe('100%');
      expect(screen.getByRole('button', { name: 'Back' })).toBeTruthy();
    });

    it('follows the body as its action changes', async () => {
      atFontScale(1);
      const withLabel = (label: string) => (
        <Sheet testID="sheet" title="Buy" close={{ label: 'Close' }} onClose={jest.fn()}>
          <SheetFooter>
            <ThemedText testID="pinned-action">{label}</ThemedText>
          </SheetFooter>
        </Sheet>
      );
      await render(withLabel('Buy for real'));
      expect(screen.getByTestId('pinned-action').props.children).toBe('Buy for real');
      await screen.rerender(withLabel('Confirm and pay'));
      expect(screen.getByTestId('pinned-action').props.children).toBe('Confirm and pay');
    });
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

describe('useToast', () => {
  afterEach(() => jest.useRealTimers());

  function Screen() {
    const toast = useToast('t');
    return (
      <View>
        <Pressable onPress={() => toast.show('Read 3 of 3 items.')} testID="go" />
        {toast.host}
      </View>
    );
  }

  it('shows what it is told, pinned to the bottom, and takes it away after four seconds', async () => {
    jest.useFakeTimers();
    await render(<Screen />);
    expect(screen.queryByTestId('t')).toBeNull();

    await fireEvent.press(screen.getByTestId('go'));
    expect(screen.getByText('Read 3 of 3 items.')).toBeTruthy();
    expect(flatten(screen.getByTestId('t').parent?.props.style).position).toBe('absolute');

    await act(async () => jest.advanceTimersByTime(TOAST_DURATION_MS));
    expect(screen.queryByTestId('t')).toBeNull();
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

  it('draws a failure without a scroll of its own where something else scrolls it', async () => {
    await render(<ErrorState inline testID="failed" title="Broken" message="No." />);
    expect(screen.getByTestId('failed').type).toBe('View');
  });

  it('says what is loading, once', async () => {
    await render(<LoadingState testID="loading" accessibilityLabel="Reading" rows={3} />);
    expect(screen.getByRole('progressbar', { name: 'Reading' })).toBeTruthy();
    expect(screen.getAllByTestId('loading-row', { includeHiddenElements: true })).toHaveLength(3);
  });
});

/** How many icons are on screen: an icon is hidden from accessibility and carries no name. */
const glyphCount = (): number =>
  (JSON.stringify(screen.toJSON()).match(/RNSVGSvgView/g) ?? []).length;

describe('FilterChip and SelectToggle', () => {
  it.each([
    ['FilterChip', FilterChip],
    ['SelectToggle', SelectToggle],
  ])('%s shows a check only when selected, and says which it is', async (_name, Control) => {
    const onPress = jest.fn();
    const chip = (selected: boolean) => (
      <Control label="Ring" accessibilityLabel="Show rings" selected={selected} onPress={onPress} />
    );
    const view = await render(chip(false));
    expect(glyphCount()).toBe(0);
    await fireEvent.press(screen.getByRole('button', { name: 'Show rings' }));
    expect(onPress).toHaveBeenCalled();

    await view.rerender(chip(true));
    expect(glyphCount()).toBe(1);
    expect(screen.getByRole('button').props.accessibilityState).toMatchObject({ selected: true });
  });
});

describe('SearchInput and ThemedField', () => {
  it('leaves the search input unnamed, and its weight to the family', async () => {
    await render(<SearchInput testID="search" value="" onChangeText={jest.fn()} />);
    expect(screen.getByTestId('search').props.accessibilityLabel).toBeUndefined();
    expect(styleOf('search').fontWeight).toBeUndefined();
    expect(screen.getByTestId('search').props.placeholder).toBe('Search players');
  });

  const field = (error: string | null) => (
    <ThemedField
      testID="field"
      label="Ceiling"
      value="7"
      onChangeText={jest.fn()}
      hint="Now 8."
      error={error}
      numeric
    />
  );

  it('names the field by its visible label, not on the input', async () => {
    await render(field(null));
    const input = screen.getByTestId('field');
    expect(input.props.accessibilityLabel).toBeUndefined();
    expect(input.props.accessibilityLabelledBy).toBe(screen.getByText('Ceiling').props.nativeID);
    expect(styleOf('field').fontWeight).toBeUndefined();
    expect(input.props['aria-invalid']).toBe(false);
    expect(screen.getByText('Now 8.')).toBeTruthy();
  });

  it('replaces the hint with the error, and says the field is invalid', async () => {
    await render(field('Not a number.'));
    expect(screen.getByTestId('field').props['aria-invalid']).toBe(true);
    expect(screen.getByText('Not a number.')).toBeTruthy();
    expect(screen.queryByText('Now 8.')).toBeNull();
    expect(styleOf('field').borderColor).toBe(colorSchemes.dark.negative);
  });

  it('can keep its hint for the focus, and passes the keyboard settings to the input', async () => {
    await render(
      <ThemedField
        testID="field"
        label="Level"
        value=""
        onChangeText={jest.fn()}
        hint="Beside the name."
        hintOnFocus
        keyboardType="numeric"
        autoCapitalize="words"
        maxLength={4}
      />,
    );
    expect(screen.queryByText('Beside the name.')).toBeNull();
    await fireEvent(screen.getByTestId('field'), 'focus');
    expect(screen.getByText('Beside the name.')).toBeTruthy();
    expect(screen.getByTestId('field').props).toMatchObject({
      keyboardType: 'numeric',
      autoCapitalize: 'words',
      maxLength: 4,
    });
  });

  it('takes the accent edge while focused and gives it back', async () => {
    await render(field(null));
    await fireEvent(screen.getByTestId('field'), 'focus');
    expect(styleOf('field').borderColor).toBe(colorSchemes.dark.accent);
    await fireEvent(screen.getByTestId('field'), 'blur');
    expect(styleOf('field').borderColor).toBe(colorSchemes.dark.border);
  });
});

describe('UnderlineTabs', () => {
  const tabs = (onSelect: (value: string) => void) => (
    <UnderlineTabs
      tabs={[
        { value: 'collections', label: 'Collections' },
        { value: 'items', label: 'Items' },
      ]}
      selected="collections"
      onSelect={onSelect}
      accessibilityLabel="Views"
    />
  );
  const tabStyle = () => flatten(screen.getByRole('tab', { name: 'Items' }).props.style);

  it('marks the chosen tab, reports a press and shares the width equally at 1x', async () => {
    atFontScale(1);
    const onSelect = jest.fn();
    await render(tabs(onSelect));
    expect(screen.getByRole('tab', { name: 'Collections' }).props.accessibilityState).toMatchObject(
      {
        selected: true,
      },
    );
    expect(tabStyle().flex).toBe(1);
    await fireEvent.press(screen.getByRole('tab', { name: 'Items' }));
    expect(onSelect).toHaveBeenCalledWith('items');
  });

  it('is a tablist with its name, and says which tabs are not chosen', async () => {
    await render(tabs(jest.fn()));
    // Read off the prop: the container is not itself an accessibility element (that would merge
    // the tabs into one stop), so a role query does not match it.
    expect(screen.getByLabelText('Views').props.accessibilityRole).toBe('tablist');
    expect(screen.getByRole('tab', { name: 'Items' }).props.accessibilityState).toMatchObject({
      selected: false,
    });
  });

  it('gives each tab the width its label needs from 1.5x', async () => {
    atFontScale(1.5);
    await render(tabs(jest.fn()));
    expect(tabStyle().flex).toBeUndefined();
    expect(tabStyle().flexBasis).toBe('auto');
  });
});

describe('SelectableRow', () => {
  const row = (onPress: () => void, onToggle: () => void) => (
    <SelectableRow
      testID="row"
      title="War Armor"
      price="10 NCG"
      lines={[{ text: 'in range' }, { text: 'in range' }]}
      accessibilityLabel="Review"
      onPress={onPress}
      toggle={{
        label: 'Select',
        accessibilityLabel: 'Select War Armor',
        selected: false,
        onPress: onToggle,
      }}
    />
  );

  it('keeps its two targets apart, and shows two equal lines', async () => {
    const onPress = jest.fn();
    const onToggle = jest.fn();
    await render(row(onPress, onToggle));
    await fireEvent.press(screen.getByRole('button', { name: 'Review' }));
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(onToggle).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: 'Select War Armor' }));
    expect(onToggle).toHaveBeenCalledTimes(1);
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(screen.getAllByText('in range')).toHaveLength(2);
  });

  it('puts the control beside the text at 1x', async () => {
    atFontScale(1);
    await render(row(jest.fn(), jest.fn()));
    expect(styleOf('row').flex).toBe(1);
  });

  it('lets the text take the whole width from 1.5x', async () => {
    atFontScale(1.5);
    await render(row(jest.fn(), jest.fn()));
    expect(styleOf('row').alignSelf).toBe('stretch');
    expect(styleOf('row').flex).toBeUndefined();
  });
});

describe('StatusLine', () => {
  it('carries the alert glyph for a failure and for a caveat, and none for the rest', async () => {
    const view = await render(<StatusLine kind="accent">Done</StatusLine>);
    expect(glyphCount()).toBe(0);
    await view.rerender(<StatusLine kind="warning">Careful</StatusLine>);
    expect(glyphCount()).toBe(1);
    await view.rerender(<StatusLine kind="negative">Failed</StatusLine>);
    expect(glyphCount()).toBe(1);
  });
});

describe('Notice', () => {
  it('carries an icon only when it says something failed or gives a caveat', async () => {
    const view = await render(<Notice text="Reading" tone="accent" />);
    expect(glyphCount()).toBe(0);
    await view.rerender(<Notice text="Failed" tone="negative" />);
    expect(glyphCount()).toBe(1);
    // A caveat is not colour alone either, but it is not the failure colour.
    await view.rerender(<Notice text="Careful" tone="warning" testID="caveat" />);
    expect(glyphCount()).toBe(1);
    expect(flatten(screen.getByTestId('caveat').props.style).color).toBe(colorSchemes.dark.warning);
  });

  it('runs its action and is announced when live', async () => {
    const onPress = jest.fn();
    await render(
      <Notice testID="notice" text="Failed" live action={{ label: 'Retry', onPress }} />,
    );
    expect(screen.getByTestId('notice').props.accessibilityLiveRegion).toBe('polite');
    await fireEvent.press(screen.getByRole('button', { name: 'Retry' }));
    expect(onPress).toHaveBeenCalled();
  });
});

describe('Meter', () => {
  it.each([
    [0.5, 50],
    [-1, 0],
    [2, 100],
    [Number.NaN, 0],
  ])('reads %p as %p percent', async (fraction, percent) => {
    await render(<Meter testID="meter" fraction={fraction} accessibilityLabel="Read" />);
    expect(screen.getByTestId('meter').props.accessibilityValue).toEqual({
      min: 0,
      max: 100,
      now: percent,
    });
  });
});

describe('RecordText', () => {
  const colorOf = (text: string) => flatten(screen.getByText(text).props.style).color;

  it('spells the record out, with negative only when losses outnumber wins', async () => {
    await render(
      <>
        <RecordText wins={8} losses={2} />
        <RecordText wins={1} losses={3} />
        <RecordText wins={0} losses={0} />
      </>,
    );
    expect(screen.getByLabelText('you won 8 of 10 matches against this player')).toBeTruthy();
    expect(screen.getByLabelText('Never fought')).toBeTruthy();
    expect(colorOf('3L')).toBe(colorSchemes.dark.negative);
    expect(colorOf('2L')).toBe(colorSchemes.dark.text.muted);
  });

  it('draws the wins in the accent', async () => {
    await render(<RecordText wins={8} losses={2} />);
    expect(colorOf('8W')).toBe(colorSchemes.dark.accent);
  });

  it('writes a zero record out on screen', async () => {
    await render(<RecordText wins={0} losses={0} />);
    expect(screen.getByText('0W · 0L')).toBeTruthy();
  });
});

describe('BootFailure', () => {
  const show = (error: string) =>
    render(<BootFailure title="Could not start" message="Open it again." error={error} />);

  it('draws the first line of the error only', async () => {
    await show('Failed to run the query\nCREATE TABLE secrets (id)');

    expect(screen.getByText('Open it again.')).toBeTruthy();
    expect(screen.getByTestId('boot-failure-detail').props.children).toBe(
      'Failed to run the query',
    );
    expect(screen.queryByText(/CREATE TABLE/)).toBeNull();
  });

  it('cuts a long line at 120 characters, and draws nothing for an empty one', async () => {
    await show('x'.repeat(400));
    expect(screen.getByTestId('boot-failure-detail').props.children).toBe(`${'x'.repeat(119)}…`);

    await cleanup();
    await show('');
    expect(screen.queryByTestId('boot-failure-detail')).toBeNull();
  });
});

describe('SelectionBar and SelectedBlock', () => {
  it('shows the selection and runs its two actions', async () => {
    const buy = jest.fn();
    const clear = jest.fn();
    await render(
      <SelectionBar
        title="1 piece"
        confirm={{ label: 'Buy', accessibilityLabel: 'Buy them', onPress: buy }}
        clear={{ label: 'Clear', accessibilityLabel: 'Clear them', onPress: clear }}
      />,
    );
    expect(screen.getByText('1 piece')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Buy them' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Clear them' }));
    expect(buy).toHaveBeenCalledTimes(1);
    expect(clear).toHaveBeenCalledTimes(1);
  });

  it.each([
    [1, true],
    [2, false],
  ])('keeps its other lines below 1.5x only (at %sx)', async (fontScale, shown) => {
    atFontScale(fontScale);
    await render(
      <SelectionBar
        testID="bar"
        title="1 piece"
        confirm={{ label: 'Buy', accessibilityLabel: 'Buy them', onPress: jest.fn() }}
        clear={{ label: 'Clear', accessibilityLabel: 'Clear them', onPress: jest.fn() }}
      >
        <ThemedText>You hold 10 NCG</ThemedText>
      </SelectionBar>,
    );
    expect(screen.getByTestId('bar-title').props.children).toBe('1 piece');
    expect(screen.queryByText('You hold 10 NCG') !== null).toBe(shown);
  });

  it('wraps what it marks', async () => {
    await render(
      <SelectedBlock>
        <ThemedText>mine</ThemedText>
      </SelectedBlock>,
    );
    expect(screen.getByText('mine')).toBeTruthy();
  });
});

describe('the props the screens added to the earlier components', () => {
  it('gives a row an eyebrow, a title id and accessibility actions', async () => {
    const onAction = jest.fn();
    await render(
      <ListRow
        testID="row"
        titleTestID="row-title"
        eyebrow="Your avatar"
        title="Valkros"
        onPress={jest.fn()}
        accessibilityHint="Swipe"
        accessibilityActions={[{ name: 'win', label: 'Record a win' }]}
        onAccessibilityAction={onAction}
      />,
    );
    expect(screen.getByText('Your avatar')).toBeTruthy();
    expect(screen.getByTestId('row-title')).toHaveTextContent('Valkros');
    expect(screen.getByTestId('row').props.accessibilityHint).toBe('Swipe');
    await fireEvent(screen.getByTestId('row'), 'accessibilityAction', {
      nativeEvent: { actionName: 'win' },
    });
    expect(onAction).toHaveBeenCalled();
  });

  it('draws an empty state without an icon, and a failure without a retry', async () => {
    await render(
      <>
        <EmptyState inline title="Nothing here" message="No match." />
        <ErrorState title="Broken" message="Cannot be tried again." />
      </>,
    );
    expect(screen.getByText('Nothing here')).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
    // The failure keeps its icon; the empty state has none.
    expect(glyphCount()).toBe(1);
  });
});

describe('PushedPage', () => {
  it('names the page in the bar, goes back, and scrolls its content', async () => {
    const onPress = jest.fn();
    await render(
      <SafeAreaInsetsContext.Provider value={{ top: 24, bottom: 16, left: 0, right: 0 }}>
        <PushedPage title="You" back={{ accessibilityLabel: 'Back', onPress }} testID="page">
          <ThemedText>content</ThemedText>
        </PushedPage>
      </SafeAreaInsetsContext.Provider>,
    );

    expect(screen.getByRole('header', { name: 'You' })).toBeTruthy();
    expect(screen.getByTestId('page')).toBeTruthy();
    expect(screen.getByText('content')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Back' }));
    expect(onPress).toHaveBeenCalled();
  });
});

describe('PushedScreen', () => {
  it('lets its scroll clear the bottom inset', async () => {
    await render(
      <SafeAreaInsetsContext.Provider value={{ top: 24, bottom: 16, left: 0, right: 0 }}>
        <PushedScreen>
          <PushedScroll testID="scroll">
            <ThemedText>content</ThemedText>
          </PushedScroll>
        </PushedScreen>
      </SafeAreaInsetsContext.Provider>,
    );
    expect(flatten(screen.getByTestId('scroll').props.contentContainerStyle)).toMatchObject({
      paddingBottom: 56,
    });
  });
});

describe('AppBar with a worded action', () => {
  it('draws it, and no line under a bar that has no title', async () => {
    await render(
      <AppBar
        testID="bar"
        back={{ accessibilityLabel: 'Back', onPress: jest.fn(), testID: 'back' }}
        trailing={<ThemedText>Edit</ThemedText>}
      />,
    );
    expect(screen.getByText('Edit')).toBeTruthy();
    expect(screen.getByTestId('back')).toBeTruthy();
    expect(styleOf('bar').borderBottomWidth).toBeUndefined();
  });
});

describe('StatLine', () => {
  const line = <StatLine testID="stat" label="ATK" exact="2.418.904.113" short="2,42 B" />;

  it.each([
    [1, 'row'],
    [2, 'column'],
  ])('shows both values at %sx, laid out as a %s', async (scale, direction) => {
    atFontScale(scale);
    await render(line);
    expect(screen.getByText('2.418.904.113')).toBeTruthy();
    expect(screen.getByText('2,42 B')).toBeTruthy();
    expect(styleOf('stat').flexDirection).toBe(direction);
    expect(screen.getByTestId('stat').props.accessibilityLabel).toBe('ATK, 2.418.904.113');
  });

  it('gives the name a minimum width that never shrinks, so "CRIT" cannot wrap near 1.45x', async () => {
    atFontScale(1.45);
    await render(<StatLine testID="stat" label="CRIT" exact="113,0000 %" short="113,0%" />);
    const label = ReactNative.StyleSheet.flatten(screen.getByText('CRIT').props.style);
    expect(label.width).toBeUndefined();
    expect(label.minWidth).toBeGreaterThan(0);
    expect(label.flexShrink).toBe(0);
  });
});

describe('CompareLine', () => {
  it.each([
    [true, 'they lead'],
    [false, 'you lead'],
  ])('says who leads in words (%s)', async (opponentAhead, verdict) => {
    await render(
      <CompareLine
        label="ATK"
        mine={{ exact: '10', short: '10', fraction: 0.5 }}
        theirs={{ exact: '20', short: '20', fraction: 1 }}
        delta="+100,0%"
        opponentAhead={opponentAhead}
        testID="compare"
      />,
    );
    expect(screen.getByText(verdict)).toBeTruthy();
    expect(screen.getByTestId('compare').props.accessibilityLabel).toBe(
      `ATK. You 10, them 20. ${verdict}, +100,0%.`,
    );
  });

  it('says "even" when the two values are equal', async () => {
    await render(
      <CompareLine
        label="ATK"
        mine={{ exact: '0', short: '0', fraction: 0 }}
        theirs={{ exact: '0', short: '0', fraction: 0 }}
        delta="—"
        opponentAhead={false}
        tied
      />,
    );
    expect(screen.getByText('even')).toBeTruthy();
    expect(screen.queryByText('you lead')).toBeNull();
  });
});

describe('CountStepper', () => {
  it('steps by name, and leaves a button that cannot act on screen, disabled', async () => {
    const onAdd = jest.fn();
    const onRemove = jest.fn();
    await render(
      <CountStepper
        label="Wins"
        value={0}
        valueTestID="count"
        remove={{ accessibilityLabel: 'Remove', onPress: onRemove, disabled: true }}
        add={{ accessibilityLabel: 'Add', onPress: onAdd }}
      />,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Add' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Remove' }));
    expect(onAdd).toHaveBeenCalledTimes(1);
    expect(onRemove).not.toHaveBeenCalled();
    expect(screen.getByTestId('count')).toHaveTextContent('0');
  });
});

describe('Catalogue', () => {
  it('renders every sample in both schemes', async () => {
    await render(
      <SafeAreaInsetsContext.Provider value={{ top: 24, bottom: 16, left: 0, right: 0 }}>
        <Catalogue />
      </SafeAreaInsetsContext.Provider>,
    );
    const tabs = () => screen.getByTestId('catalogue-underline-tabs');
    expect(flatten(tabs().props.style).borderBottomColor).toBe(colorSchemes.dark.divider);
    await fireEvent.press(screen.getByTestId('catalogue-scheme'));
    expect(flatten(tabs().props.style).borderBottomColor).toBe(colorSchemes.light.divider);
  });
});

describe('PageSection and StatusLine', () => {
  const section = (first: boolean, alert = false) => (
    <PageSection
      first={first}
      alert={alert}
      label="Purchases"
      caption="What these do."
      captionTestID="caption"
      testID="section"
    >
      <ThemedText>Body</ThemedText>
    </PageSection>
  );

  it.each([1, 2])('names the section and keeps its caption visible at %s×', async (scale) => {
    atFontScale(scale);
    await render(section(false));
    expect(screen.getByRole('header', { name: 'Purchases' })).toBeTruthy();
    expect(screen.getByTestId('caption').props.children).toBe('What these do.');
    expect(screen.getByText('Body')).toBeTruthy();
  });

  it('sets a section off with a hairline, except the first of a page', async () => {
    await render(section(false));
    expect(styleOf('section').borderTopWidth).toBe(1);
    expect(styleOf('section').borderTopColor).toBe(colorSchemes.dark.divider);
    await screen.rerender(section(true));
    expect(styleOf('section').borderTopWidth).toBe(0);
  });

  it('draws an alert label in the negative tone', async () => {
    await render(section(true, true));
    expect(flatten(screen.getByText('Purchases').props.style).color).toBe(
      colorSchemes.dark.negative,
    );
  });

  it('gives a negative line an icon and keeps accent and neutral lines plain', async () => {
    await render(
      <>
        <StatusLine kind="negative" live testID="bad">
          Wrong passphrase.
        </StatusLine>
        <StatusLine kind="accent" testID="good">
          Saved.
        </StatusLine>
      </>,
    );
    expect(screen.getByTestId('bad').props.accessibilityLiveRegion).toBe('polite');
    expect(screen.getByTestId('good').props.accessibilityLiveRegion).toBeUndefined();
    expect(glyphCount()).toBe(1);
    expect(flatten(screen.getByTestId('good').props.style).color).toBe(colorSchemes.dark.accent);
  });

  it('lets a field take pasted text over several lines, or hide a passphrase', async () => {
    await render(
      <>
        <ThemedField testID="paste" label="Text" value="" onChangeText={jest.fn()} multiline />
        <ThemedField testID="secret" label="Passphrase" value="" onChangeText={jest.fn()} secret />
      </>,
    );
    expect(screen.getByTestId('paste').props.multiline).toBe(true);
    expect(screen.getByTestId('paste').props.secureTextEntry).toBe(false);
    expect(screen.getByTestId('secret').props.secureTextEntry).toBe(true);
    expect(styleOf('paste').minHeight).toBeGreaterThan(styleOf('secret').minHeight as number);
  });
});
