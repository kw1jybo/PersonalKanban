import { CATEGORY_NAME_MAX_LENGTH } from '@personalkanban/shared';
import { describe, expect, it } from 'vitest';
import { parseCategoryForm } from '../src/parse-category-form';

describe('parseCategoryForm', () => {
  it('accepts a name and a colour, trimming the name', () => {
    const result = parseCategoryForm({ name: '  Home ', colour: 'green' });

    expect(result).toStrictEqual({ success: true, input: { name: 'Home', colour: 'green' } });
  });

  it.each([
    { name: 'a blank name', values: { name: '  ', colour: 'green' }, message: 'Enter a name' },
    {
      name: 'a long name',
      values: { name: 'a'.repeat(CATEGORY_NAME_MAX_LENGTH + 1), colour: 'green' },
      message: `Name must be ${String(CATEGORY_NAME_MAX_LENGTH)} characters or fewer`,
    },
    { name: 'no colour', values: { name: 'Home', colour: '' }, message: 'Choose a colour' },
  ])('rejects $name', ({ values, message }) => {
    const result = parseCategoryForm(values);

    expect(result).toStrictEqual({ success: false, message });
  });
});
