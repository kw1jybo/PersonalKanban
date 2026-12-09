import { InMemoryCategoryRepository } from '../src/in-memory-category-repository';
import { describeCategoryRepository } from './category-repository.contract-test';

describeCategoryRepository('InMemoryCategoryRepository', () =>
  Promise.resolve({ repository: new InMemoryCategoryRepository() }),
);
