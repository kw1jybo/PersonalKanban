import { WorkItemIdSchema, type WorkItem } from '@personalkanban/shared';
import { describe, expect, it } from 'vitest';
import type { WorkItemService } from '../src/work-item-service';
import * as th from './test-fixtures';

type Write = (service: WorkItemService) => Promise<WorkItem>;

interface ConcurrentCase {
  name: string;
  writes: Write[];
}

/** The ids `makeBoard` creates. A, B and C are in To Do; D and E are archived out of it. */
const A = WorkItemIdSchema.parse('id-1');
const B = WorkItemIdSchema.parse('id-2');
const D = WorkItemIdSchema.parse('id-4');
const E = WorkItemIdSchema.parse('id-5');

const create =
  (title: string): Write =>
  (service) =>
    service.createWorkItem({
      categoryId: null,
      size: null,
      assignedTo: null,
      title,
      notes: '',
      state: 'todo',
    });

const CASES: ConcurrentCase[] = [
  { name: 'two creates in one column', writes: [create('F'), create('G')] },
  {
    name: 'two edits to one item',
    writes: [
      (service) => service.updateWorkItem({ id: A, title: 'New title' }),
      (service) => service.updateWorkItem({ id: A, notes: 'New notes' }),
    ],
  },
  {
    name: 'two moves into one column',
    writes: [
      (service) => service.moveWorkItem({ id: A, state: 'done', position: 0 }),
      (service) => service.moveWorkItem({ id: B, state: 'done', position: 0 }),
    ],
  },
  {
    name: 'two archives from one column',
    writes: [
      (service) => service.archiveWorkItem({ id: A }),
      (service) => service.archiveWorkItem({ id: B }),
    ],
  },
  {
    name: 'two restores into one column',
    writes: [
      (service) => service.restoreWorkItem({ id: D }),
      (service) => service.restoreWorkItem({ id: E }),
    ],
  },
  {
    name: 'two deletes of one item',
    writes: [
      (service) => service.deleteWorkItem({ id: D }),
      (service) => service.deleteWorkItem({ id: D }),
    ],
  },
  {
    name: 'a refused write between two good ones',
    writes: [
      (service) => service.archiveWorkItem({ id: A }),
      (service) => service.moveWorkItem({ id: A, state: 'done', position: 0 }),
      create('F'),
    ],
  },
];

async function makeBoard(): Promise<WorkItemService> {
  const { service } = th.makeTestService();
  for (const title of ['A', 'B', 'C', 'D', 'E']) {
    await create(title)(service);
  }
  await service.archiveWorkItem({ id: D });
  await service.archiveWorkItem({ id: E });
  return service;
}

/** Each write's outcome, starting the next only when the last has finished. */
async function oneAfterAnother(service: WorkItemService, writes: Write[]) {
  const outcomes: PromiseSettledResult<WorkItem>[] = [];
  for (const write of writes) {
    outcomes.push(...(await Promise.allSettled([write(service)])));
  }
  return outcomes;
}

/** Each write's outcome, starting them all before any has finished. */
function allAtOnce(service: WorkItemService, writes: Write[]) {
  return Promise.allSettled(writes.map((write) => write(service)));
}

/** Everything a caller can see afterwards. */
async function everythingIn(service: WorkItemService) {
  return { board: await service.getBoard(), archived: await service.listArchived() };
}

describe('WorkItemService - concurrent writes', () => {
  it.each(CASES)('behaves as if made in turn: $name', async ({ writes }) => {
    // Two identical boards. The clock is fixed and ids count up, so their results can be compared whole.
    const inTurn = await makeBoard();
    const together = await makeBoard();
    const expectedOutcomes = await oneAfterAnother(inTurn, writes);
    const expected = await everythingIn(inTurn);

    const outcomes = await allAtOnce(together, writes);
    const actual = await everythingIn(together);

    expect(outcomes).toStrictEqual(expectedOutcomes);
    expect(actual).toStrictEqual(expected);
  });
});
