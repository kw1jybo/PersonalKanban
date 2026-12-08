import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import * as th from './test-fixtures';
import type { FastifyInstance } from 'fastify';
import {
  NOTES_MAX_LENGTH,
  TITLE_MAX_LENGTH,
  type UpdateWorkItemInput,
  type WorkItem,
} from '@personalkanban/shared';

describe('workItem router - update', () => {
  let app: FastifyInstance;

  let setNow: (date: Date) => void;
  let createdItem: WorkItem;

  beforeEach(async () => {
    ({ app, setNow } = await th.makeTestApp());
    // With notes, so a test can tell "left alone" from "wiped", and has something to clear.
    createdItem = await th.createItem(app, {
      title: 'Write the tests',
      notes: 'Original notes',
      state: 'todo',
    });
    setNow(th.FIXED_CLOCK_DATE_ARCHIVED());
  });

  afterEach(async () => {
    await app.close();
  });

  async function getItemFromBoard(app: FastifyInstance, id: string): Promise<WorkItem | undefined> {
    const board = await th.getBoard(app);
    return board.todo.find((item) => item.id === id);
  }

  interface UpdateCase {
    name: string;
    sent: Omit<UpdateWorkItemInput, 'id'>;
    stored: Omit<UpdateWorkItemInput, 'id'>;
  }

  it.each<UpdateCase>([
    {
      name: 'title',
      sent: { title: 'Updated Title' },
      stored: { title: 'Updated Title' },
    },
    {
      name: 'notes',
      sent: { notes: 'Updated Notes' },
      stored: { notes: 'Updated Notes' },
    },
    {
      name: 'title and notes',
      sent: { title: 'Updated Title', notes: 'Updated Notes' },
      stored: { title: 'Updated Title', notes: 'Updated Notes' },
    },
    {
      name: 'title trimmed',
      sent: { title: '   Updated Title   ' },
      stored: { title: 'Updated Title' },
    },
    {
      name: 'title max length',
      sent: { title: 'A'.repeat(TITLE_MAX_LENGTH) },
      stored: { title: 'A'.repeat(TITLE_MAX_LENGTH) },
    },
    {
      name: 'notes max length',
      sent: { notes: 'A'.repeat(NOTES_MAX_LENGTH) },
      stored: { notes: 'A'.repeat(NOTES_MAX_LENGTH) },
    },
    {
      name: 'notes cleared',
      sent: { notes: '' },
      stored: { notes: '' },
    },
  ])('updated $name', async ({ sent, stored }) => {
    const callItem = await th.updateItem(app, { id: createdItem.id, ...sent });
    const actualItem = await getItemFromBoard(app, createdItem.id);
    const expected = {
      ...createdItem,
      ...stored,
      updatedAt: th.FIXED_CLOCK_DATE_STRING_ARCHIVED,
    };
    expect(actualItem).toStrictEqual(expected);
    expect(callItem).toStrictEqual(expected);
  });

  // failure cases

  interface RejectedCase {
    name: string;
    sent: UpdateCase['sent'];
    code: string;
    field: string;
  }

  const rejectedCases: RejectedCase[] = [
    {
      name: 'title max length + 1',
      sent: { title: 'a'.repeat(TITLE_MAX_LENGTH + 1) },
      code: 'too_big',
      field: 'title',
    },
    {
      name: 'title whitespace only',
      sent: { title: '   ' },
      code: 'too_small',
      field: 'title',
    },
    {
      name: 'title empty',
      sent: { title: '' },
      code: 'too_small',
      field: 'title',
    },
    {
      name: 'notes max length + 1',
      sent: { notes: 'a'.repeat(NOTES_MAX_LENGTH + 1) },
      code: 'too_big',
      field: 'notes',
    },
  ];

  it.each(rejectedCases)('updated $name', async ({ sent, code, field }) => {
    const res = await app.inject({
      method: 'POST',
      cookies: th.SIGNED_IN,
      url: '/trpc/workItem.update',
      payload: { id: createdItem.id, ...sent },
    });
    const actualItem = await getItemFromBoard(app, createdItem.id);

    expect(res.statusCode).toBe(400);
    expect(th.validationIssues(res)).toStrictEqual([{ code, path: [field] }]);
    expect(actualItem).toStrictEqual(createdItem);
  });

  // Not a row in the table above: "not found" is a domain error, so its message is plain text.
  it('rejects an unknown id with 404', async () => {
    const res = await app.inject({
      method: 'POST',
      cookies: th.SIGNED_IN,
      url: '/trpc/workItem.update',
      payload: { id: 'non-existent-id', title: 'Updated Title' },
    });
    const actualItem = await getItemFromBoard(app, createdItem.id);

    expect(res.statusCode).toBe(404);
    // The message too, because a misspelled URL is also a 404.
    expect(res.json()).toMatchObject({ error: { message: 'Work item non-existent-id not found' } });
    expect(actualItem).toStrictEqual(createdItem);
  });
});
