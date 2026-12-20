import { InMemoryBillRepository } from '../src/in-memory-bill-repository';
import { describeBillRepository } from './bill-repository.contract-test';

describeBillRepository('InMemoryBillRepository', () =>
  Promise.resolve({ repository: new InMemoryBillRepository() }),
);
