import { InMemoryUserRepository } from '../src/in-memory-user-repository';
import { describeUserRepository } from './user-repository.contract-test';

describeUserRepository('InMemoryUserRepository', () =>
  Promise.resolve({ repository: new InMemoryUserRepository() }),
);
