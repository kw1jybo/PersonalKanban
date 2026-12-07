import { InMemoryWorkItemRepository } from '../src/in-memory-work-item-repository';
import { describeWorkItemRepository } from './work-item-repository.contract-test';

describeWorkItemRepository('InMemoryWorkItemRepository', () =>
  Promise.resolve({ repository: new InMemoryWorkItemRepository() }),
);
