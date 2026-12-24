import { costOf, enhanceWords } from './enhanceState';
import { describeSpend } from './spendState';

const STEP = { runeId: 1, ticker: 'T', from: 4, stones: 60, crystal: 0, ncg: 3 };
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
