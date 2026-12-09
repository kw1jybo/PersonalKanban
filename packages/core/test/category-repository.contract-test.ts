import { CategoryIdSchema } from '@personalkanban/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { CategoryRepository } from '../src/category-repository';
import * as th from './test-fixtures';

/** A fresh, empty repository for one test, and how to clean up after it. */
export interface CategoryRepositoryUnderTest {
  repository: CategoryRepository;
  dispose?: () => Promise<void>;
}

export function describeCategoryRepository(
  name: string,
  makeRepository: () => Promise<CategoryRepositoryUnderTest>,
): void {
  describe(name, () => {
    let repository: CategoryRepository;
    let dispose: (() => Promise<void>) | undefined;

    beforeEach(async () => {
      const made = await makeRepository();
      repository = made.repository;
      dispose = made.dispose;
    });

    afterEach(async () => {
      await dispose?.();
    });

    const home = th.makeCategory();
    const work = th.makeCategory({ id: 'category-2', name: 'Work', colour: 'red' });

    it('returns saved categories from get and list', async () => {
      await repository.save(home);
      await repository.save(work);

      const found = await repository.get(home.id);
      const listed = await repository.list();

      expect(found).toStrictEqual(home);
      expect(listed).toStrictEqual([home, work]);
    });

    it('returns undefined from get for an unknown id', async () => {
      const found = await repository.get(CategoryIdSchema.parse('unknown'));

      expect(found).toBeUndefined();
    });

    it('replaces a category saved twice with the same id', async () => {
      await repository.save(home);
      const renamed = { ...home, name: 'House', colour: 'green' as const };

      await repository.save(renamed);

      const listed = await repository.list();
      expect(listed).toStrictEqual([renamed]);
    });

    it('removes the one category it deletes, and says whether there was one', async () => {
      await repository.save(home);
      await repository.save(work);

      const first = await repository.delete(home.id);
      const again = await repository.delete(home.id);

      const listed = await repository.list();
      expect([first, again]).toStrictEqual([true, false]);
      expect(listed).toStrictEqual([work]);
    });

    it('does not change a stored category when a returned one is changed', async () => {
      await repository.save(home);

      const fetched = await repository.get(home.id);
      for (const category of [...(await repository.list()), ...(fetched ? [fetched] : [])]) {
        category.name = 'Changed';
      }

      const listed = await repository.list();
      expect(listed).toStrictEqual([home]);
    });
  });
}
