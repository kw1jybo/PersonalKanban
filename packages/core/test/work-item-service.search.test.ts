import type { WorkItemState } from '@personalkanban/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import * as th from './test-fixtures';

describe('WorkItemService - search', () => {
  let setup: th.TestService;

  beforeEach(async () => {
    setup = th.makeTestService();
    // Created out of board order, so the order of the answer cannot be the order of creation.
    await add('done paint', 'done');
    await add('first paint', 'backlog');
    await add('something else', 'backlog');
    await add('second paint', 'backlog');
    const early = await add('archived early paint', 'todo');
    const late = await add('archived late paint', 'todo');
    setup.setNow(th.FIXED_CLOCK_DATE_ARCHIVED());
    await setup.service.archiveWorkItem({ id: early.id });
    setup.setNow(th.FIXED_CLOCK_DATE_RESTORED());
    await setup.service.archiveWorkItem({ id: late.id });
  });

  function add(title: string, state: WorkItemState) {
    return setup.service.createWorkItem({
      title,
      notes: '',
      state,
      categoryId: null,
      size: null,
      assignedTo: null,
    });
  }

  it.each([
    {
      name: 'the board only, column by column',
      includeArchived: false,
      titles: ['first paint', 'second paint', 'done paint'],
    },
    {
      name: 'the archive too, after the board, latest first',
      includeArchived: true,
      titles: [
        'first paint',
        'second paint',
        'done paint',
        'archived late paint',
        'archived early paint',
      ],
    },
  ])('searches $name', async ({ includeArchived, titles }) => {
    const found = await setup.service.searchWorkItems({ text: 'paint', includeArchived });

    expect(found.map((item) => item.title)).toStrictEqual(titles);
  });

  it('answers with nothing when nothing matches', async () => {
    const found = await setup.service.searchWorkItems({ text: 'roof', includeArchived: true });

    expect(found).toStrictEqual([]);
  });
});
