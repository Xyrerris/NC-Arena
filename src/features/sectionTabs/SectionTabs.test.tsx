/**
 * The section bar: it says which section is current, goes to another with `replace` (the sections
 * are siblings, so no history is built), and does nothing when the current one is pressed again.
 */

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { SectionFrame, SectionTabs } from './SectionTabs';

const mockReplace = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ replace: mockReplace }) }));

const press = async (label: string): Promise<void> => {
  await act(async () => {
    fireEvent.press(screen.getByText(label));
  });
};

describe('SectionTabs', () => {
  beforeEach(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    mockReplace.mockClear();
  });
  afterEach(async () => {
    await cleanup();
  });

  it('marks the current section as selected', async () => {
    await render(<SectionTabs current="collection" />);

    const [arena, collection] = screen.getAllByRole('tab');

    expect(arena?.props.accessibilityState).toMatchObject({ selected: false });
    expect(collection?.props.accessibilityState).toMatchObject({ selected: true });
  });

  it('goes to the collection from the arena by replacing the route', async () => {
    await render(<SectionTabs current="arena" />);

    await press('Collection');

    expect(mockReplace).toHaveBeenCalledWith('/collection');
  });

  it('goes back to the arena from the collection', async () => {
    await render(<SectionTabs current="collection" />);

    await press('Arena');

    expect(mockReplace).toHaveBeenCalledWith('/');
  });

  it('goes to the runes, between the collection and the equipment', async () => {
    await render(<SectionTabs current="collection" />);

    await press('Runes');

    expect(mockReplace).toHaveBeenCalledWith('/runes');
    expect(screen.getAllByRole('tab').map((tab) => tab.props.accessibilityLabel)).toEqual([
      'Arena',
      'Collection',
      'Runes',
      'Equip',
    ]);
  });

  it('goes to the upgrade section by replacing the route', async () => {
    await render(<SectionTabs current="collection" />);

    await press('Equip');

    expect(mockReplace).toHaveBeenCalledWith('/upgrade');
  });

  it('does nothing when the current section is pressed again', async () => {
    await render(<SectionTabs current="arena" />);

    await press('Arena');

    expect(mockReplace).not.toHaveBeenCalled();
  });

  it('puts the screen and the bar together', async () => {
    await render(
      <SectionFrame current="arena">
        <Text>the screen</Text>
      </SectionFrame>,
    );

    expect(screen.getByText('the screen')).toBeTruthy();
    expect(screen.getByTestId('section-tabs')).toBeTruthy();
  });
});
