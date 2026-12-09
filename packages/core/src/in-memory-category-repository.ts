import type { Category, CategoryId } from '@personalkanban/shared';
import type { CategoryRepository } from './category-repository';

export class InMemoryCategoryRepository implements CategoryRepository {
  private readonly categories = new Map<CategoryId, Category>();

  list(): Promise<Category[]> {
    return Promise.resolve([...this.categories.values()].map((category) => ({ ...category })));
  }

  get(id: CategoryId): Promise<Category | undefined> {
    const category = this.categories.get(id);
    return Promise.resolve(category === undefined ? undefined : { ...category });
  }

  save(category: Category): Promise<void> {
    this.categories.set(category.id, { ...category });
    return Promise.resolve();
  }

  delete(id: CategoryId): Promise<boolean> {
    return Promise.resolve(this.categories.delete(id));
  }
}
