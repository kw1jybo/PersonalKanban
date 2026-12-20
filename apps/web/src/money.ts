const CENTS_IN_DOLLAR = 100;
const AMOUNT_TEXT = /^\d+(\.\d{1,2})?$/;

const FORMAT = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

/** Such as `$1,200.00`. */
export function formatMoney(cents: number): string {
  return FORMAT.format(cents / CENTS_IN_DOLLAR);
}

/** The amount for a box that is edited: `12.50`, with no sign or commas. */
export function centsToText(cents: number | null): string {
  if (cents === null) {
    return '';
  }
  const wholeDollars = Math.floor(cents / CENTS_IN_DOLLAR);
  return `${String(wholeDollars)}.${String(cents % CENTS_IN_DOLLAR).padStart(2, '0')}`;
}

export type AmountResult = { success: true; cents: number | null } | { success: false };

/**
 * What was typed in an amount box, in whole cents, or `null` when it is empty. A leading `$` and commas are
 * allowed, and so are one or two decimals. The sum is done on the text, so there is no rounding to go wrong.
 */
export function parseAmount(text: string): AmountResult {
  const cleaned = text.trim().replace(/^\$/, '').replaceAll(',', '');
  if (cleaned === '') {
    return { success: true, cents: null };
  }
  if (!AMOUNT_TEXT.test(cleaned)) {
    return { success: false };
  }
  const [dollars = '', fraction = ''] = cleaned.split('.');
  return {
    success: true,
    cents: Number(dollars) * CENTS_IN_DOLLAR + Number(fraction.padEnd(2, '0')),
  };
}
