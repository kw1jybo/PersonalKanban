import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  WorkItemIdSchema,
  WorkItemNumberSchema,
  type WorkItem,
  type WorkItemId,
} from '@personalkanban/shared';
import * as th from './test-fixtures';
import type { WorkItemRepository } from '../src/work-item-repository';

const ARCHIVED_AT = '2026-01-03T00:00:00.000Z';

// Two stored items never share a board number, and a database refuses it. The fixture's default is 1.
function makeSecondItem(overrides: Parameters<typeof th.makeWorkItem>[0]): WorkItem {
  return th.makeWorkItem({ boardNumber: WorkItemNumberSchema.parse(2), ...overrides });
}

/** A fresh, empty repository for one test, and how to clean up after it. */
export interface RepositoryUnderTest {
  repository: WorkItemRepository;
  /** For an implementation that holds something open, such as a database connection. */
  dispose?: () => Promise<void>;
}

export function describeWorkItemRepository(
  name: string,
  // Async, because a database has to be opened and set up before it can be used.
  makeRepository: () => Promise<RepositoryUnderTest>,
): void {
  describe(name, () => {
    let repository: WorkItemRepository;
    let dispose: (() => Promise<void>) | undefined;

    beforeEach(async () => {
      const made = await makeRepository();
      repository = made.repository;
      dispose = made.dispose;
    });

    afterEach(async () => {
      await dispose?.();
    });

    // Like get, but fails the test with a clear message instead of returning undefined.
    async function getOrFail(id: WorkItemId): Promise<WorkItem> {
      const item = await repository.get(id);
      if (item === undefined) {
        throw new Error(`Expected item ${id} to exist`);
      }
      return item;
    }

    it('returns a saved item from get', async () => {
      const item = th.makeWorkItem();
      await repository.save(item);
      expect(await repository.get(item.id)).toStrictEqual(item);
    });

    it('keeps the size of a saved item, and takes it away when it is saved without one', async () => {
      const item = th.makeWorkItem({ size: 'large' });
      await repository.save(item);
      expect(await repository.get(item.id)).toStrictEqual(item);

      const cleared = { ...item, size: null };
      await repository.save(cleared);
      expect(await repository.get(item.id)).toStrictEqual(cleared);
    });

    it('keeps who a saved item is assigned to, and takes it away when it is saved without', async () => {
      const item = th.makeWorkItem({ assignedTo: 'Sam' });
      await repository.save(item);
      expect(await repository.get(item.id)).toStrictEqual(item);

      const cleared = { ...item, assignedTo: null };
      await repository.save(cleared);
      expect(await repository.get(item.id)).toStrictEqual(cleared);
    });

    it('returns undefined from get for an unknown id', async () => {
      expect(await repository.get(WorkItemIdSchema.parse('unknown-id'))).toBeUndefined();
    });

    it('finds an item by its board number, archived or not', async () => {
      const first = th.makeWorkItem({ id: 'first' });
      const second = makeSecondItem({ id: 'second', archivedAt: ARCHIVED_AT });
      await repository.saveMany([first, second]);

      const found = [
        await repository.getByNumber(first.boardNumber),
        await repository.getByNumber(second.boardNumber),
        await repository.getByNumber(WorkItemNumberSchema.parse(3)),
      ];

      expect(found).toStrictEqual([first, second, undefined]);
    });

    it('does not change a stored item when an item from getByNumber is changed', async () => {
      const item = th.makeWorkItem({ title: 'Original' });
      await repository.save(item);

      const fetched = await repository.getByNumber(item.boardNumber);
      if (fetched !== undefined) {
        fetched.title = 'Changed';
      }

      expect((await getOrFail(item.id)).title).toBe('Original');
    });

    it('replaces an item saved twice with the same id', async () => {
      const item = th.makeWorkItem();
      await repository.save(item);
      await repository.save({ ...item, title: 'Changed' });
      expect(await repository.list({ archived: false })).toStrictEqual([
        { ...item, title: 'Changed' },
      ]);
    });

    it('lists only active items when archived is false', async () => {
      const active = th.makeWorkItem({ id: 'active' });
      const archived = makeSecondItem({ id: 'archived', archivedAt: ARCHIVED_AT });
      await repository.saveMany([active, archived]);
      expect(await repository.list({ archived: false })).toStrictEqual([active]);
    });

    it('lists only archived items when archived is true', async () => {
      const active = th.makeWorkItem({ id: 'active' });
      const archived = makeSecondItem({ id: 'archived', archivedAt: ARCHIVED_AT });
      await repository.saveMany([active, archived]);
      expect(await repository.list({ archived: true })).toStrictEqual([archived]);
    });

    it('saves every item passed to saveMany', async () => {
      const first = th.makeWorkItem({ id: 'first' });
      const second = makeSecondItem({ id: 'second' });
      await repository.saveMany([first, second]);
      expect(await repository.get(first.id)).toStrictEqual(first);
      expect(await repository.get(second.id)).toStrictEqual(second);
    });

    it('returns true from delete and removes the item', async () => {
      const item = th.makeWorkItem();
      await repository.save(item);
      expect(await repository.delete(item.id)).toBe(true);
      expect(await repository.get(item.id)).toBeUndefined();
    });

    it('returns false from delete for an unknown id', async () => {
      expect(await repository.delete(WorkItemIdSchema.parse('unknown-id'))).toBe(false);
    });

    it('does not change a stored item when the saved one is changed', async () => {
      const item = th.makeWorkItem({ title: 'Original' });
      await repository.save(item);
      item.title = 'Changed';
      expect((await getOrFail(item.id)).title).toBe('Original');
    });

    it('does not change a stored item when an item from get is changed', async () => {
      const item = th.makeWorkItem({ title: 'Original' });
      await repository.save(item);
      const fetched = await getOrFail(item.id);
      fetched.title = 'Changed';
      expect((await getOrFail(item.id)).title).toBe('Original');
    });

    it('does not change a stored item when an item from list is changed', async () => {
      const item = th.makeWorkItem({ title: 'Original' });
      await repository.save(item);
      for (const listed of await repository.list({ archived: false })) {
        listed.title = 'Changed';
      }
      expect((await getOrFail(item.id)).title).toBe('Original');
    });

    it('counts 1, 2, 3 from nextBoardNumber', async () => {
      const first = await repository.nextBoardNumber();
      const second = await repository.nextBoardNumber();
      const third = await repository.nextBoardNumber();
      expect([first, second, third]).toStrictEqual([1, 2, 3]);
    });

    it('does not reuse a number after a delete', async () => {
      const first = await repository.nextBoardNumber();
      const item = th.makeWorkItem({ boardNumber: first });
      await repository.save(item);
      await repository.delete(item.id);
      expect(await repository.nextBoardNumber()).toBe(2);
    });
  });
}
