import { describe, expect, it } from 'vitest';
import {
  CATEGORY_NAME_MAX_LENGTH,
  CreateCategoryInputSchema,
  UpdateCategoryInputSchema,
} from '../../src/schemas/category';

const LONGEST_NAME = 'a'.repeat(CATEGORY_NAME_MAX_LENGTH);

describe('CreateCategoryInputSchema', () => {
  it.each([
    { name: 'a name and a colour', sent: 'Home', kept: 'Home' },
    { name: 'a name with spaces around it', sent: '  Home \n', kept: 'Home' },
    { name: 'a name at max length', sent: LONGEST_NAME, kept: LONGEST_NAME },
  ])('accepts $name', ({ sent, kept }) => {
    const result = CreateCategoryInputSchema.parse({ name: sent, colour: 'blue' });

    expect(result).toStrictEqual({ name: kept, colour: 'blue' });
  });

  it.each([
    { name: 'an empty name', input: { name: '', colour: 'blue' }, path: ['name'] },
    { name: 'a blank name', input: { name: '   ', colour: 'blue' }, path: ['name'] },
    { name: 'a long name', input: { name: `${LONGEST_NAME}a`, colour: 'blue' }, path: ['name'] },
    {
      name: 'a colour outside the set',
      input: { name: 'Home', colour: '#ff0000' },
      path: ['colour'],
    },
    { name: 'no colour', input: { name: 'Home' }, path: ['colour'] },
  ])('rejects $name', ({ input, path }) => {
    const result = CreateCategoryInputSchema.safeParse(input);

    const paths = result.error?.issues.map((issue) => issue.path);
    expect(paths).toStrictEqual([path]);
  });
});

describe('UpdateCategoryInputSchema', () => {
  it('leaves out what was not sent', () => {
    const result = UpdateCategoryInputSchema.parse({ id: 'category-1' });

    expect(result).toStrictEqual({ id: 'category-1' });
  });
});
