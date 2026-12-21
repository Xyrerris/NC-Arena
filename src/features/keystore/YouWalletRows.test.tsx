/**
 * The wallet rows on "You": what the store says, said in one line, and read again when the list
 * comes back from the page that writes to it.
 */

import { act, cleanup, render, screen } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { serialisePurchaseLog, type PurchaseRecord } from '@/core/common/purchaseLog';
import { ArenaDataProvider, type PurchaseStore, type RosterRepository } from '@/core/data';
import {
  createStubLiveData,
  createTestDatabase,
  createTestRepository,
  type TestDatabase,
} from '@/core/testing';

import { YouWalletRows } from './YouWalletRows';

let mockFocus: () => void = () => {};

jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual<{
    useEffect: (effect: () => void, deps: unknown[]) => void;
  }>('react');
  return {
    useFocusEffect: (effect: () => void) => {
      mockFocus = effect;
      useEffect(effect, [effect]);
    },
  };
});

const unsettled = (id: string): PurchaseRecord => ({
  id,
  productId: id,
  planet: 'heimdall',
  itemId: 1,
  price: 10,
  mode: 'live',
  status: 'sent',
  at: 0,
  transactionId: null,
  note: null,
});

describe('YouWalletRows', () => {
  let handle: TestDatabase;
  let repository: RosterRepository;
  let limit: number | null;
  let mode: string | null;
  let log: string | null;

  const purchases: PurchaseStore = {
    getLimit: () => limit,
    setLimit: () => {},
    getBatchLimit: () => null,
    setBatchLimit: () => {},
    getLog: () => log,
    setLog: () => {},
    getMode: () => mode,
    setMode: () => {},
  };

  const wrapper = ({ children }: { children: ReactNode }) => (
    <ArenaDataProvider value={{ repository, useLiveData: createStubLiveData(), purchases }}>
      {children}
    </ArenaDataProvider>
  );

  beforeEach(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    handle = createTestDatabase();
    repository = createTestRepository(handle.db).repository;
    limit = null;
    mode = null;
    log = null;
  });

  afterEach(async () => {
    await cleanup();
    handle.close();
  });

  it('says there is no keystore, that purchases are off and that there is no limit', async () => {
    await render(<YouWalletRows onPress={jest.fn()} liveBuilt />, { wrapper });

    expect(screen.getByText('No keystore · Real purchases off · no limit')).toBeTruthy();
    expect(screen.queryByTestId('you-row-unsettled')).toBeNull();
  });

  it('reads the store again when the list is focused', async () => {
    await render(<YouWalletRows onPress={jest.fn()} liveBuilt />, { wrapper });

    limit = 12.5;
    await act(async () => mockFocus());

    expect(screen.getByText(/limit 12,5 NCG$/)).toBeTruthy();
  });

  it('says only that real purchases are on, when they are', async () => {
    mode = 'live';
    await render(<YouWalletRows onPress={jest.fn()} liveBuilt />, { wrapper });

    expect(screen.getByText('Real purchases: ON')).toBeTruthy();
  });

  it('keeps them off in a build that cannot send, whatever is stored', async () => {
    mode = 'live';
    await render(<YouWalletRows onPress={jest.fn()} liveBuilt={false} />, { wrapper });

    expect(screen.getByText(/Real purchases off/)).toBeTruthy();
  });

  it('puts unsettled purchases first, on a row of their own', async () => {
    log = serialisePurchaseLog([unsettled('a'), unsettled('b')]);
    await render(<YouWalletRows onPress={jest.fn()} liveBuilt />, { wrapper });

    expect(screen.getByText('2 purchases whose end is not known')).toBeTruthy();
    const rows = screen.getAllByRole('button').map((row) => row.props.testID as string);
    expect(rows).toEqual(['you-row-unsettled', 'you-row-wallet']);
  });
});
