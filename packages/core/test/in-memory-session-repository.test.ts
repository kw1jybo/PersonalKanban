import { InMemorySessionRepository } from '../src/in-memory-session-repository';
import { describeSessionRepository } from './session-repository.contract-test';

describeSessionRepository('InMemorySessionRepository', () =>
  Promise.resolve({ repository: new InMemorySessionRepository() }),
);
