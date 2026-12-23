import { WorkItemSchema, type WorkItem } from '@personalkanban/shared';
import { describe, expect, it } from 'vitest';
import { assigneeNames } from '../src/assignee-names';
import { assignedToFrom } from '../src/assigned-to-value';

function makeItem(id: string, assignedTo: string | null): WorkItem {
  return WorkItemSchema.parse({
    id,
    boardNumber: 1,
    title: 'Item',
    notes: '',
    state: 'todo',
    categoryId: null,
    size: null,
    assignedTo,
    position: 0,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    archivedAt: null,
  });
}

describe('assigneeNames', () => {
  it('lists each name once, in alphabetical order', () => {
    const items = ['Sam', 'Alex', 'Sam', 'Jo'].map((assignedTo, index) =>
      makeItem(`item-${String(index)}`, assignedTo),
    );

    expect(assigneeNames(items)).toStrictEqual(['Alex', 'Jo', 'Sam']);
  });

  it('keeps the first spelling when names differ only in capitals', () => {
    const items = [makeItem('a', 'Sam'), makeItem('b', 'SAM')];

    expect(assigneeNames(items)).toStrictEqual(['Sam']);
  });

  it('leaves out items that are not assigned', () => {
    const items = [makeItem('a', null), makeItem('b', 'Sam')];

    expect(assigneeNames(items)).toStrictEqual(['Sam']);
  });

  it('is empty for no items', () => {
    expect(assigneeNames([])).toStrictEqual([]);
  });
});

describe('assignedToFrom', () => {
  it.each([
    { value: '', result: null },
    { value: '   ', result: null },
    { value: '\t\n', result: null },
    { value: 'Sam', result: 'Sam' },
    { value: ' Sam ', result: ' Sam ' },
  ])('turns $value into $result', ({ value, result }) => {
    expect(assignedToFrom(value)).toBe(result);
  });
});
