import { describe, expect, it } from 'vitest';
import { CATEGORY_STYLES } from '../src/category-styles';

/** How bright a `#rrggbb` colour looks, from 0 to 1, as the accessibility guidelines (WCAG) define it. */
function luminance(hex: string): number {
  const channel = (start: number) => {
    const value = Number.parseInt(hex.slice(start, start + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

/** From 1 (the same colour) to 21 (black on white). */
function contrast(first: string, second: string): number {
  const [darker, lighter] = [luminance(first), luminance(second)].toSorted((a, b) => a - b);
  return ((lighter ?? 0) + 0.05) / ((darker ?? 0) + 0.05);
}

describe('CATEGORY_STYLES', () => {
  it.each(Object.values(CATEGORY_STYLES))('has readable text on $label', ({ background, text }) => {
    const ratio = contrast(background, text);

    // The guidelines' minimum for ordinary text.
    expect(ratio).toBeGreaterThanOrEqual(4.5);
  });
});
