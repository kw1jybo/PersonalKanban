import { describe, expect, it } from 'vitest';
import { centsToText, formatMoney, parseAmount } from '../src/money';

describe('parseAmount', () => {
  it.each([
    { text: '12.50', cents: 1250 },
    { text: '12.5', cents: 1250 },
    { text: '12', cents: 1200 },
    { text: '0', cents: 0 },
    { text: '0.07', cents: 7 },
    { text: '$1,200.00', cents: 120_000 },
    { text: '  45.10  ', cents: 4510 },
    { text: '19.99', cents: 1999 },
    { text: '', cents: null },
    { text: '   ', cents: null },
  ])('reads "$text" as $cents', ({ text, cents }) => {
    expect(parseAmount(text)).toStrictEqual({ success: true, cents });
  });

  it.each(['abc', '-5', '1.234', '1.', '.5', '1,2,3x', '12.5.0', '1e3'])('refuses "%s"', (text) => {
    expect(parseAmount(text)).toStrictEqual({ success: false });
  });
});

describe('centsToText', () => {
  it.each([
    { cents: 1250, text: '12.50' },
    { cents: 7, text: '0.07' },
    { cents: 120_000, text: '1200.00' },
    { cents: 0, text: '0.00' },
    { cents: null, text: '' },
  ])('writes $cents as "$text"', ({ cents, text }) => {
    expect(centsToText(cents)).toBe(text);
  });

  it('can be read back as the same amount', () => {
    expect(parseAmount(centsToText(1999))).toStrictEqual({ success: true, cents: 1999 });
  });
});

describe('formatMoney', () => {
  it.each([
    { cents: 120_000, text: '$1,200.00' },
    { cents: 5, text: '$0.05' },
  ])('shows $cents as $text', ({ cents, text }) => {
    expect(formatMoney(cents)).toBe(text);
  });
});
