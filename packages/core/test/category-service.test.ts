import { CategoryIdSchema } from '@personalkanban/shared';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CategoryRepository } from '../src/category-repository';
import type { CategoryService } from '../src/category-service';
import { ConflictError, NotFoundError } from '../src/errors';
import * as th from './test-fixtures';

const UNKNOWN = CategoryIdSchema.parse('unknown');

describe('CategoryService', () => {
  let service: CategoryService;
  let categories: CategoryRepository;

  beforeEach(() => {
    ({ categoryService: service, categories } = th.makeTestService());
  });

  const create = (name: string) => service.createCategory({ name, colour: 'blue' });

  it('creates a category with a new id', async () => {
    const created = await create('Home');

    const listed = await service.listCategories();
    expect(created).toStrictEqual({ id: 'category-1', name: 'Home', colour: 'blue' });
    expect(listed).toStrictEqual([created]);
  });

  it('lists categories by name, whatever order they were made in', async () => {
    for (const name of ['work', 'Allotment', 'Home']) {
      await create(name);
    }

    const listed = await service.listCategories();

    const names = listed.map((category) => category.name);
    expect(names).toStrictEqual(['Allotment', 'Home', 'work']);
  });

  it.each(['Home', 'home', 'HOME'])('refuses a second category called %s', async (name) => {
    await create('Home');

    const creating = create(name);

    await expect(creating).rejects.toThrow(
      new ConflictError(`There is already a category called ${name}`),
    );
    expect(await service.listCategories()).toHaveLength(1);
  });

  it('keeps one of two categories of the same name created at once', async () => {
    const outcomes = await Promise.allSettled([create('Home'), create('Home')]);

    const statuses = outcomes.map((outcome) => outcome.status);
    expect(statuses).toStrictEqual(['fulfilled', 'rejected']);
  });

  it.each([
    { name: 'the name', changes: { name: 'House' } },
    { name: 'the colour', changes: { colour: 'red' as const } },
    { name: 'the capitals of its own name', changes: { name: 'HOME' } },
  ])('changes $name', async ({ changes }) => {
    const created = await create('Home');

    const updated = await service.updateCategory({ id: created.id, ...changes });

    expect(updated).toStrictEqual({ ...created, ...changes });
    expect(await service.listCategories()).toStrictEqual([updated]);
  });

  it('refuses to rename a category to the name of another', async () => {
    await create('Home');
    const work = await create('Work');

    const updating = service.updateCategory({ id: work.id, name: 'home' });

    await expect(updating).rejects.toThrow(ConflictError);
  });

  it('writes nothing when nothing is different', async () => {
    const created = await create('Home');
    const save = vi.spyOn(categories, 'save');

    const updated = await service.updateCategory({ id: created.id, name: 'Home' });

    expect(updated).toStrictEqual(created);
    expect(save).not.toHaveBeenCalled();
  });

  it('deletes a category and returns it', async () => {
    const home = await create('Home');
    const work = await create('Work');

    const deleted = await service.deleteCategory({ id: home.id });

    expect(deleted).toStrictEqual(home);
    expect(await service.listCategories()).toStrictEqual([work]);
  });

  it.each([
    { name: 'update', run: () => service.updateCategory({ id: UNKNOWN, name: 'Home' }) },
    { name: 'delete', run: () => service.deleteCategory({ id: UNKNOWN }) },
  ])('refuses to $name a category that does not exist', async ({ run }) => {
    const running = run();

    await expect(running).rejects.toThrow(new NotFoundError('Category', UNKNOWN));
  });
});
