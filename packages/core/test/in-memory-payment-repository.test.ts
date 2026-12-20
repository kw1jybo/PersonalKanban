import { InMemoryPaymentRepository } from '../src/in-memory-payment-repository';
import { describePaymentRepository } from './payment-repository.contract-test';

describePaymentRepository('InMemoryPaymentRepository', () =>
  Promise.resolve({ repository: new InMemoryPaymentRepository() }),
);
