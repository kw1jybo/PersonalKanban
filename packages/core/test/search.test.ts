import { CategoryIdSchema, WorkItemNumberSchema } from '@personalkanban/shared';
import { describe, expect, it } from 'vitest';
import { matchesSearch } from '../src/search';
import * as th from './test-fixtures';

const HOME = CategoryIdSchema.parse('category-1');
const WORK = CategoryIdSchema.parse('category-2');

const item = th.makeWorkItem({
  boardNumber: WorkItemNumberSchema.parse(12),
  title: 'Paint the Fence',
  notes: 'Buy two tins of GREEN paint',
  categoryId: HOME,
  assignedTo: 'Sam Rivera',
});

describe('matchesSearch', () => {
  it.each([
    { name: 'no text', text: '', found: true },
    { name: 'only spaces', text: '   ', found: true },
    { name: 'part of the title', text: 'fen', found: true },
    { name: 'the title in other capitals', text: 'PAINT THE', found: true },
    { name: 'part of the notes', text: 'green', found: true },
    { name: 'text with spaces around it', text: '  fence ', found: true },
    { name: 'the item name', text: 'PK-12', found: true },
    { name: 'the item name in lower case', text: 'pk-12', found: true },
    { name: 'the start of the item name', text: 'PK-1', found: false },
    { name: 'a letter of the name prefix only', text: 'k', found: false },
    { name: 'part of who it is assigned to', text: 'rive', found: true },
    { name: 'who it is assigned to in other capitals', text: 'SAM', found: true },
    { name: 'words it does not have', text: 'roof', found: false },
  ])('says $found for $name', ({ text, found }) => {
    const result = matchesSearch(item, { text });

    expect(result).toBe(found);
  });

  it.each([
    { name: 'its own category', search: { text: '', categoryId: HOME }, found: true },
    { name: 'another category', search: { text: '', categoryId: WORK }, found: false },
    { name: 'its category and its text', search: { text: 'fence', categoryId: HOME }, found: true },
    {
      name: 'its text in another category',
      search: { text: 'fence', categoryId: WORK },
      found: false,
    },
    {
      name: 'its category but other text',
      search: { text: 'roof', categoryId: HOME },
      found: false,
    },
  ])('says $found for $name', ({ search, found }) => {
    const result = matchesSearch(item, search);

    expect(result).toBe(found);
  });

  it('leaves an item without a category out of a category search', () => {
    const result = matchesSearch(th.makeWorkItem(), { text: '', categoryId: HOME });

    expect(result).toBe(false);
  });
});
