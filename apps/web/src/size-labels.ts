import type { WorkItemSize } from '@personalkanban/shared';

// Records keyed by every size: adding a sixth size fails to compile until it has both wordings.

/** What a size is called in a list. */
export const SIZE_LABELS: Record<WorkItemSize, string> = {
  'x-small': 'Extra small',
  small: 'Small',
  medium: 'Medium',
  large: 'Large',
  'x-large': 'Extra large',
};

/** What a size says on a card, where there is little room. */
export const SIZE_ABBREVIATIONS: Record<WorkItemSize, string> = {
  'x-small': 'XS',
  small: 'S',
  medium: 'M',
  large: 'L',
  'x-large': 'XL',
};
