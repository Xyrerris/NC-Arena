/**
 * Reads the market for the stones of every rune that can still grow, a few at a time (ADR-0055).
 *
 * Only when asked: it is about fifty requests to a public service. One stone can be asked about on
 * its own (ADR-0061). What was read stays until the next reading or until the screen is left.
 */

import { useCallback, useEffect, useRef, useState } from 'react';

import { readMaterialMarket, type MaterialOutcome } from '@/core/collection';
import type { StoneLot } from '@/core/common';
import { useArenaData } from '@/core/data';
import type { Planet } from '@/core/model';

/** By ticker. A stone that is not here was not read. */
export type StoneOutcomes = ReadonlyMap<string, MaterialOutcome<StoneLot>>;

export interface StonePrices {
  readonly phase: 'idle' | 'running' | 'done' | 'stopped';
  readonly outcomes: StoneOutcomes;
  readonly total: number;
  readonly failed: number;
  readonly start: () => void;
  readonly stop: () => void;
  readonly retryFailed: () => void;
  /** The one stone being asked about on its own. */
  readonly finding: string | null;
  /** Asks about one stone, and gives what it found; null when it was not asked or was left. */
  readonly find: (ticker: string) => Promise<StoneOutcomes | null>;
  /** Drops lots that are no longer to be had, so the prices are worked out from the others. */
  readonly forget: (productIds: readonly string[]) => void;
}

const NOTHING_READ: StoneOutcomes = new Map();

export const useStonePrices = (planet: Planet, tickers: readonly string[]): StonePrices => {
  const { stoneMarket } = useArenaData();
  if (stoneMarket === undefined) {
    throw new Error(
      'The Runes screen needs `stoneMarket` on ArenaData. The route layer supplies it in ' +
        'src/app/_layout.tsx, and in a test it is part of the provider value.',
    );
  }
  const [phase, setPhase] = useState<StonePrices['phase']>('idle');
  const [outcomes, setOutcomes] = useState(NOTHING_READ);
  const [total, setTotal] = useState(0);
  const run = useRef<AbortController | null>(null);
  const [finding, setFinding] = useState<string | null>(null);
  const single = useRef<AbortController | null>(null);
  useEffect(
    () => () => {
      run.current?.abort();
      single.current?.abort();
    },
    [],
  );

  const read = useCallback(
    (wanted: readonly string[], kept: StoneOutcomes) => {
      run.current?.abort();
      const controller = new AbortController();
      run.current = controller;
      setPhase('running');
      setOutcomes(kept);
      setTotal(kept.size + wanted.length);
      void readMaterialMarket(
        wanted,
        (ticker, signal) => stoneMarket.scanStones(planet, ticker, { signal }),
        {
          signal: controller.signal,
          onSettled: (ticker, outcome) =>
            setOutcomes((before) => new Map(before).set(ticker, outcome)),
        },
      ).then(() => {
        if (!controller.signal.aborted) setPhase('done');
      });
    },
    [stoneMarket, planet],
  );

  const find = useCallback(
    async (ticker: string): Promise<StoneOutcomes | null> => {
      // Set at the press and not at the next render, so two quick presses are one question.
      if (single.current !== null) return null;
      const controller = new AbortController();
      single.current = controller;
      setFinding(ticker);
      const found = new Map<string, MaterialOutcome<StoneLot>>();
      try {
        await readMaterialMarket(
          [ticker],
          (each, signal) => stoneMarket.scanStones(planet, each, { signal }),
          {
            signal: controller.signal,
            onSettled: (each, outcome) => found.set(each, outcome),
          },
        );
      } finally {
        single.current = null;
        setFinding(null);
      }
      if (controller.signal.aborted) return null;
      setOutcomes((before) => new Map([...before, ...found]));
      return found;
    },
    [stoneMarket, planet],
  );

  const forget = useCallback((productIds: readonly string[]) => {
    const gone = new Set(productIds);
    setOutcomes(
      (before) =>
        new Map(
          [...before].map(([ticker, outcome]) => [
            ticker,
            outcome.kind === 'ready'
              ? {
                  ...outcome,
                  listings: outcome.listings.filter((lot) => !gone.has(lot.productId)),
                }
              : outcome,
          ]),
        ),
    );
  }, []);

  const failed = [...outcomes].filter(([, outcome]) => outcome.kind === 'failed');
  return {
    phase,
    outcomes,
    total,
    failed: failed.length,
    forget,
    finding,
    find,
    start: () => read(tickers, NOTHING_READ),
    stop: () => {
      run.current?.abort();
      setPhase('stopped');
    },
    retryFailed: () =>
      read(
        failed.map(([ticker]) => ticker),
        new Map([...outcomes].filter(([, outcome]) => outcome.kind === 'ready')),
      ),
  };
};
