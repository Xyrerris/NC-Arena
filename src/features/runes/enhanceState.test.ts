import { costOf, enhanceWords } from './enhanceState';
import { canChange, describeSpend } from './spendState';

const STEP = { runeId: 1, ticker: 'T', from: 4, levels: 1, stones: 60, crystal: 0, ncg: 3 };
const transactionId = 'ab'.repeat(32);

it('names only what the level costs', () => {
  expect(costOf(STEP)).toBe('60 stones · 3 NCG');
});

it('offers another press only when nothing is on its way, done or in doubt', () => {
  const open = (state: Parameters<typeof describeSpend>[0]) =>
    describeSpend(state, enhanceWords(STEP)).open;
  expect(open({ kind: 'idle' })).toBe(true);
  expect(open({ kind: 'problem', message: 'x' })).toBe(true);
  expect(open({ kind: 'working' })).toBe(false);
  expect(open({ kind: 'waiting', transactionId, uncertain: true })).toBe(false);
  expect(open({ kind: 'settled', transactionId, outcome: { kind: 'unknown', message: 'x' } })).toBe(
    false,
  );
  expect(
    open({ kind: 'settled', transactionId, outcome: { kind: 'confirmed', blockIndex: 1 } }),
  ).toBe(false);
  expect(
    open({
      kind: 'settled',
      transactionId,
      outcome: { kind: 'failed', reason: 'x', pieceGone: false },
    }),
  ).toBe(true);
});

it('never calls an unknown end a failure', () => {
  const { text } = describeSpend(
    { kind: 'settled', transactionId, outcome: { kind: 'unknown', message: 'Still waiting.' } },
    enhanceWords(STEP),
  );
  expect(text).toContain('Do not enhance this rune again');
});

it('lets the levels change only while nothing was sent, or once the chain refused it', () => {
  expect(canChange({ kind: 'idle' })).toBe(true);
  expect(canChange({ kind: 'problem', message: 'x' })).toBe(true);
  expect(canChange({ kind: 'working' })).toBe(false);
  expect(canChange({ kind: 'waiting', transactionId, uncertain: false })).toBe(false);
  const settled = (kind: 'failed' | 'unknown' | 'confirmed') =>
    canChange({
      kind: 'settled',
      transactionId,
      outcome:
        kind === 'failed'
          ? { kind, reason: 'x', pieceGone: false }
          : kind === 'unknown'
            ? { kind, message: 'x' }
            : { kind, blockIndex: 1 },
    });
  expect(settled('failed')).toBe(true);
  expect(settled('unknown')).toBe(false);
  expect(settled('confirmed')).toBe(false);
});
