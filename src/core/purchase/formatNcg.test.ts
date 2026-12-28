import { formatNcg, formatUnitNcg } from './formatNcg';

describe('formatNcg', () => {
  it('writes whole prices bare and groups thousands the way the app does', () => {
    expect(formatNcg(1)).toBe('1');
    expect(formatNcg(1250)).toBe('1.250');
    expect(formatNcg(0)).toBe('0');
  });

  it('writes up to two decimals with a comma, and drops a trailing zero', () => {
    expect(formatNcg(142.5)).toBe('142,5');
    expect(formatNcg(0.25)).toBe('0,25');
    expect(formatNcg(3.05)).toBe('3,05');
    expect(formatNcg(1234.56)).toBe('1.234,56');
  });

  it('does not show a real price as zero', () => {
    expect(formatNcg(0.004)).toBe('<0,01');
  });
});

it('writes the price of one piece with three digits that count', () => {
  const each = (price: number, quantity: number) => formatUnitNcg(price, quantity);
  expect(each(1, 116)).toBe('0,00862');
  expect(each(10, 12)).toBe('0,833');
  expect(each(1, 2)).toBe('0,5');
  expect(each(3, 1)).toBe('3');
  expect(each(2500.5, 2)).toBe('1.250,25');
  expect(each(0.01, 48000)).toBe('0,00000021');
});
