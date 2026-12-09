import type { Category, CategoryId } from '@personalkanban/shared';

export interface CategoryRepository {
  list(): Promise<Category[]>;
  get(id: CategoryId): Promise<Category | undefined>;
  save(category: Category): Promise<void>;
  delete(id: CategoryId): Promise<boolean>;
}
