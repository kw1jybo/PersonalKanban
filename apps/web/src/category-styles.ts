import type { CategoryColour } from '@personalkanban/shared';

export interface CategoryStyle {
  label: string;
  background: string;
  /** Readable on that background: a test checks the contrast of every pair. */
  text: string;
}

const WHITE = '#ffffff';
const DARK = '#1f2937';

// A Record keyed by every colour: adding one to `shared` fails to compile until it has a look here.
export const CATEGORY_STYLES: Record<CategoryColour, CategoryStyle> = {
  red: { label: 'Red', background: '#b91c1c', text: WHITE },
  orange: { label: 'Orange', background: '#c2410c', text: WHITE },
  yellow: { label: 'Yellow', background: '#facc15', text: DARK },
  green: { label: 'Green', background: '#15803d', text: WHITE },
  blue: { label: 'Blue', background: '#1d4ed8', text: WHITE },
  purple: { label: 'Purple', background: '#7e22ce', text: WHITE },
  pink: { label: 'Pink', background: '#be185d', text: WHITE },
  grey: { label: 'Grey', background: '#4b5563', text: WHITE },
};
