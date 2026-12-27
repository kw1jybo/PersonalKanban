import type {
  Category,
  CategoryId,
  CategoryIdInput,
  CreateCategoryInput,
  UpdateCategoryInput,
} from '@personalkanban/shared';
import type { CategoryDeps } from './deps';
import { ConflictError, NotFoundError } from '@kw1/tools-ts';

export function createCategoryService(deps: CategoryDeps) {
  /** Makes an operation wait for the writes before it, as in `createWorkItemService`. */
  function oneAtATime<Input, Result>(operation: (input: Input) => Promise<Result>) {
    return (input: Input) => deps.writes(() => operation(input));
  }

  async function findExisting(id: CategoryId): Promise<Category> {
    const existing = await deps.categories.get(id);
    if (existing === undefined) {
      throw new NotFoundError('Category', id);
    }
    return existing;
  }

  /** No two categories share a name, whatever the capitals. `ownId` may keep its own. */
  async function refuseTakenName(name: string, ownId?: CategoryId): Promise<void> {
    const wanted = name.toLowerCase();
    const categories = await deps.categories.list();
    const taken = categories.some(
      (category) => category.id !== ownId && category.name.toLowerCase() === wanted,
    );
    if (taken) {
      throw new ConflictError(`There is already a category called ${name}`);
    }
  }

  /** By name, so a list of them reads the same everywhere. */
  async function listCategories(): Promise<Category[]> {
    const categories = await deps.categories.list();
    return categories.toSorted((a, b) => a.name.localeCompare(b.name));
  }

  async function createCategory(input: CreateCategoryInput): Promise<Category> {
    await refuseTakenName(input.name);

    const category: Category = {
      id: deps.newCategoryId(),
      name: input.name,
      colour: input.colour,
    };

    await deps.categories.save(category);
    return category;
  }

  async function updateCategory(input: UpdateCategoryInput): Promise<Category> {
    const existing = await findExisting(input.id);

    const name = input.name ?? existing.name;
    const colour = input.colour ?? existing.colour;
    if (name === existing.name && colour === existing.colour) {
      return existing;
    }
    await refuseTakenName(name, existing.id);

    const updated: Category = { ...existing, name, colour };

    await deps.categories.save(updated);
    return updated;
  }

  /** Its items stay, without a category. */
  async function takeOffItems(id: CategoryId): Promise<void> {
    const items = [
      ...(await deps.workItems.list({ archived: false })),
      ...(await deps.workItems.list({ archived: true })),
    ];
    // `updatedAt` stays: nobody edited these items.
    const changed = items
      .filter((item) => item.categoryId === id)
      .map((item) => ({ ...item, categoryId: null }));
    await deps.workItems.saveMany(changed);
  }

  /** Removes a category, and returns it as it was. */
  async function deleteCategory(input: CategoryIdInput): Promise<Category> {
    const existing = await findExisting(input.id);
    // The items first: if anything stops here, no item points at a category that is gone.
    await takeOffItems(existing.id);
    await deps.categories.delete(existing.id);
    return existing;
  }

  return {
    listCategories,
    createCategory: oneAtATime(createCategory),
    updateCategory: oneAtATime(updateCategory),
    deleteCategory: oneAtATime(deleteCategory),
  };
}

export type CategoryService = ReturnType<typeof createCategoryService>;
