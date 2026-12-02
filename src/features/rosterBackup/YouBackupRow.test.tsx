/**
 * The way to a backup does not depend on there being anybody to be (ADR-0033): the row is on
 * "You" over an empty roster, which is what a wiped phone shows.
 */

import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { ArenaDataProvider, type RosterRepository } from '@/core/data';
import {
  createStubLiveData,
  createTestDatabase,
  createTestRepository,
  type TestDatabase,
} from '@/core/testing';

import { YouBackupRow } from './YouBackupRow';

describe('YouBackupRow', () => {
  let handle: TestDatabase;
  let repository: RosterRepository;

  beforeEach(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    handle = createTestDatabase();
    repository = createTestRepository(handle.db).repository;
  });

  afterEach(async () => {
    await cleanup();
    handle.close();
  });

  const wrapper = ({ children }: { children: ReactNode }) => (
    <ArenaDataProvider value={{ repository, useLiveData: createStubLiveData() }}>
      {children}
    </ArenaDataProvider>
  );

  it('is there over an empty roster with nobody chosen, and opens', async () => {
    const onPress = jest.fn();
    await render(<YouBackupRow onPress={onPress} />, { wrapper });

    expect(screen.getByText('No players yet')).toBeTruthy();
    fireEvent.press(screen.getByTestId('you-row-backup'));
    expect(onPress).toHaveBeenCalled();
  });

  it('claims no number before the roster is read', async () => {
    await render(<YouBackupRow onPress={jest.fn()} />, {
      wrapper: ({ children }: { children: ReactNode }) => (
        <ArenaDataProvider
          value={{ repository, useLiveData: createStubLiveData({ loaded: false }) }}
        >
          {children}
        </ArenaDataProvider>
      ),
    });

    expect(screen.getByRole('button', { name: 'Roster backup' })).toBeTruthy();
    expect(screen.queryByText('No players yet')).toBeNull();
  });

  it('counts what a backup would hold', async () => {
    const made = repository.createPlayer({
      name: 'Nyx',
      level: 1,
      gameCode: '',
      combatPower: 1,
      score: 1,
      hp: 1,
      atk: 1,
      def: 1,
      critPercent: 1,
      hit: 1,
      spd: 1,
    });
    expect(made.ok).toBe(true);
    await render(<YouBackupRow onPress={jest.fn()} />, { wrapper });

    expect(screen.getByText('1 player, kept only on this device')).toBeTruthy();
  });
});
