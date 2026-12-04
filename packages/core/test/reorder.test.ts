import { beforeEach, describe, expect, it } from 'vitest';
import { type WorkItem } from '@personalkanban/shared';
import * as th from './test-fixtures';
import { insertAt } from '../src/reorder';

describe('reorder', () => {
  let column: WorkItem[];

  // A fresh column for each test, so a test that damages it can't affect the next one.
  beforeEach(() => {
    column = Array.from({ length: 7 }, (_, i) =>
      th.makeWorkItem({ id: `item-${String(i + 1)}`, position: i }),
    );
  });

  it('inserts new item at the start of a column', () => {
    const newItem = th.makeWorkItem({ id: 'new-item', position: 17 });
    const reordered: WorkItem[] = insertAt(column, newItem, 0);
    expect(reordered).toEqual([
      { ...newItem, position: 0 },
      ...column.map((item, i) => ({ ...item, position: i + 1 })),
    ]);
  });

  it('inserts new item in the middle of a column', () => {
    const indexToInsert = 3;
    const newItem = th.makeWorkItem({ id: 'new-item', position: 157 });
    const reordered: WorkItem[] = insertAt(column, newItem, indexToInsert);
    expect(reordered).toEqual([
      ...column.slice(0, indexToInsert),
      { ...newItem, position: indexToInsert },
      ...column
        .slice(indexToInsert)
        .map((item, i) => ({ ...item, position: i + indexToInsert + 1 })),
    ]);
  });

  it('inserts new item at the end of a column', () => {
    const newItem = th.makeWorkItem({ id: 'new-item', position: 0 });
    const reordered: WorkItem[] = insertAt(column, newItem, 7);
    expect(reordered).toEqual([...column, { ...newItem, position: 7 }]);
  });

  it('moves an existing item to the start of a column', () => {
    const itemToMove: WorkItem = th.itemAt(column, 4);
    const reordered: WorkItem[] = insertAt(column, itemToMove, 0);
    expect(reordered).toEqual([
      { ...itemToMove, position: 0 },
      ...column
        .filter((item) => item.id !== itemToMove.id)
        .map((item, i) => ({ ...item, position: i + 1 })),
    ]);
  });

  it('moves an existing item to the middle of a column', () => {
    const itemToMove: WorkItem = th.itemAt(column, 1);
    const indexToInsert = 4;
    const others = column.filter((item) => item.id !== itemToMove.id);
    const reordered: WorkItem[] = insertAt(column, itemToMove, indexToInsert);
    expect(reordered).toEqual([
      // Renumbered too: taking the item out shifts the ones that came after it.
      ...others.slice(0, indexToInsert).map((item, i) => ({ ...item, position: i })),
      { ...itemToMove, position: indexToInsert },
      ...others
        .slice(indexToInsert)
        .map((item, i) => ({ ...item, position: i + indexToInsert + 1 })),
    ]);
  });

  it('moves an existing item to empty column', () => {
    const itemToMove: WorkItem = th.itemAt(column, 1);
    const reordered: WorkItem[] = insertAt([], itemToMove, 0);
    expect(reordered).toEqual([{ ...itemToMove, position: 0 }]);
  });

  it('does not change its inputs', () => {
    const before = column.map((item) => ({ ...item }));
    insertAt(column, th.itemAt(column, 1), 4);
    expect(column).toStrictEqual(before);
  });

  it('clamps an index past the end', () => {
    const newItem = th.makeWorkItem({ id: 'new-item', position: 99 });
    const reordered: WorkItem[] = insertAt(column, newItem, 50);
    expect(reordered).toHaveLength(column.length + 1);
    expect(reordered[column.length]).toEqual({ ...newItem, position: column.length });
  });

  it('treats a negative index as the start', () => {
    const newItem = th.makeWorkItem({ id: 'new-item', position: 99 });
    const reordered: WorkItem[] = insertAt(column, newItem, -1);
    expect(reordered[0]).toEqual({ ...newItem, position: 0 });
  });
});
