import { WorkItemSchema, type Board, type WorkItem } from '@personalkanban/shared';
import { describe, expect, it } from 'vitest';
import { filterBoard, NO_SEARCH, toItemFilter } from '../src/board-search';

describe('toItemFilter', () => {
  it.each([
    { name: 'nothing typed or chosen', values: NO_SEARCH },
    { name: 'only spaces typed', values: { ...NO_SEARCH, text: '   ' } },
    { name: 'only "include archive" ticked', values: { ...NO_SEARCH, includeArchived: true } },
  ])('asks for everything with $name', ({ values }) => {
    const filter = toItemFilter(values);

    expect(filter).toBeUndefined();
  });

  it.each([
    { name: 'text', values: { ...NO_SEARCH, text: 'paint' }, expected: { text: 'paint' } },
    {
      name: 'a category',
      values: { ...NO_SEARCH, categoryId: 'category-1' },
      expected: { text: '', categoryId: 'category-1' },
    },
  ])('filters by $name', ({ values, expected }) => {
    const filter = toItemFilter(values);

    expect(filter).toStrictEqual(expected);
  });
});

describe('filterBoard', () => {
  function item(id: string, title: string): WorkItem {
    return WorkItemSchema.parse({
      id,
      boardNumber: 1,
      title,
      notes: '',
      state: 'todo',
      categoryId: null,
      size: null,
      assignedTo: null,
      position: 0,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
      archivedAt: null,
    });
  }

  it('keeps the matching items of every column, in order', () => {
    const board: Board = {
      backlog: [item('a', 'paint a'), item('b', 'other'), item('c', 'paint c')],
      todo: [item('d', 'other')],
      in_progress: [item('e', 'paint e')],
      blocked: [item('f', 'paint f')],
      done: [item('g', 'paint g')],
    };

    const filtered = filterBoard(board, { text: 'paint' });

    expect(filtered).toStrictEqual({
      backlog: [item('a', 'paint a'), item('c', 'paint c')],
      todo: [],
      in_progress: [item('e', 'paint e')],
      blocked: [item('f', 'paint f')],
      done: [item('g', 'paint g')],
    });
  });

  it('finds an item by who it is assigned to', () => {
    const sams = WorkItemSchema.parse({ ...item('a', 'paint a'), assignedTo: 'Sam Rivera' });
    const board: Board = {
      backlog: [sams, item('b', 'other')],
      todo: [],
      in_progress: [],
      blocked: [],
      done: [],
    };

    const filtered = filterBoard(board, { text: 'rivera' });

    expect(filtered.backlog).toStrictEqual([sams]);
  });
});
