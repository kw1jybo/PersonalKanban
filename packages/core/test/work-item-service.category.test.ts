import { CategoryIdSchema, type CategoryId, type WorkItem } from '@personalkanban/shared';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ValidationError } from '../src/errors';
import * as th from './test-fixtures';

const UNKNOWN = CategoryIdSchema.parse('unknown');
const LATER = th.FIXED_CLOCK_DATE_ARCHIVED();

describe('work items and their category', () => {
  let setup: th.TestService;
  let home: CategoryId;
  let work: CategoryId;

  beforeEach(async () => {
    setup = th.makeTestService();
    home = (await setup.categoryService.createCategory({ name: 'Home', colour: 'blue' })).id;
    work = (await setup.categoryService.createCategory({ name: 'Work', colour: 'red' })).id;
  });

  function create(categoryId: CategoryId | null): Promise<WorkItem> {
    const input = {
      title: 'A',
      notes: '',
      state: 'todo' as const,
      categoryId,
      size: null,
      assignedTo: null,
    };
    return setup.service.createWorkItem(input);
  }

  it('stores the category an item is created with', async () => {
    const created = await create(home);

    const board = await setup.service.getBoard();
    expect(created.categoryId).toBe(home);
    expect(board.todo).toStrictEqual([created]);
  });

  it('refuses to create an item in a category that does not exist', async () => {
    const creating = create(UNKNOWN);

    await expect(creating).rejects.toThrow(new ValidationError('Category unknown does not exist'));
    const board = await setup.service.getBoard();
    expect(board.todo).toStrictEqual([]);
    // No number was used up.
    expect((await create(null)).boardNumber).toBe(1);
  });

  interface CategoryChange {
    name: string;
    change: () => CategoryId | null | undefined;
    expected: () => CategoryId | null;
  }

  it.each<CategoryChange>([
    { name: 'gives it another', change: () => work, expected: () => work },
    { name: 'takes it away', change: () => null, expected: () => null },
    { name: 'keeps it when none is sent', change: () => undefined, expected: () => home },
  ])('$name on update', async ({ change, expected }) => {
    const created = await create(home);
    setup.setNow(LATER);

    const updated = await setup.service.updateWorkItem({
      id: created.id,
      title: 'B',
      categoryId: change(),
    });

    expect(updated).toStrictEqual({
      ...created,
      title: 'B',
      categoryId: expected(),
      updatedAt: LATER.toISOString(),
    });
  });

  it('counts a new category alone as an edit', async () => {
    const created = await create(null);
    setup.setNow(LATER);

    const updated = await setup.service.updateWorkItem({ id: created.id, categoryId: home });

    expect(updated).toStrictEqual({
      ...created,
      categoryId: home,
      updatedAt: LATER.toISOString(),
    });
  });

  it('writes nothing when the same category is sent', async () => {
    const created = await create(home);
    const save = vi.spyOn(setup.repository, 'save');

    await setup.service.updateWorkItem({ id: created.id, categoryId: home });

    expect(save).not.toHaveBeenCalled();
  });

  it('refuses to move an item into a category that does not exist', async () => {
    const created = await create(home);

    const updating = setup.service.updateWorkItem({ id: created.id, categoryId: UNKNOWN });

    await expect(updating).rejects.toThrow(ValidationError);
    expect((await setup.service.getBoard()).todo).toStrictEqual([created]);
  });

  it('takes a deleted category off its items, on the board and archived, and no others', async () => {
    const onBoard = await create(home);
    const elsewhere = await create(work);
    const toArchive = await create(home);
    const archived = await setup.service.archiveWorkItem({ id: toArchive.id });
    setup.setNow(th.FIXED_CLOCK_DATE_RESTORED());

    await setup.categoryService.deleteCategory({ id: home });

    const board = await setup.service.getBoard();
    const archive = await setup.service.listArchived();
    // `updatedAt` has not moved: nobody edited these items.
    expect(board.todo).toStrictEqual([{ ...onBoard, categoryId: null }, elsewhere]);
    expect(archive).toStrictEqual([{ ...archived, categoryId: null }]);
  });

  // Both are queued, so the delete cannot land between the check and the save.
  it('leaves no item in a category deleted while the item was being created', async () => {
    await Promise.allSettled([create(home), setup.categoryService.deleteCategory({ id: home })]);

    const board = await setup.service.getBoard();
    expect(board.todo.map((item) => item.categoryId)).toStrictEqual([null]);
  });
});
