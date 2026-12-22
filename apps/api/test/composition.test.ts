import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CreateBillInputSchema } from '@personalkanban/shared';
import { createAppServices } from '../src/composition';

const credentials = { username: 'ada', password: 'a long test password' };

describe('createAppServices on a file', () => {
  let directory: string;

  beforeEach(() => {
    directory = mkdtempSync(join(tmpdir(), 'personalkanban-'));
  });

  afterEach(() => {
    rmSync(directory, { recursive: true, force: true });
  });

  // The real hasher, tokens and SQLite repositories together, as the command and the server use them.
  it('keeps a sign-in working after the database is closed and opened again', async () => {
    const filename = join(directory, 'kanban.db');
    const first = await createAppServices(filename);
    await first.auth.setPassword(credentials);
    const signIn = await first.auth.login(credentials);
    await first.close();

    const second = await createAppServices(filename);
    const user = await second.auth.authenticate(signIn.token);
    await second.close();

    expect(user).toEqual(signIn.user);
    expect(signIn.user.username).toBe('ada');
  });

  it('keeps a bill and its payment after the database is closed and opened again', async () => {
    const filename = join(directory, 'kanban.db');
    const first = await createAppServices(filename);
    const bill = await first.bills.createBill(
      CreateBillInputSchema.parse({
        name: 'Rent',
        amountCents: 120_000,
        notes: '',
        frequency: 'monthly',
        due: { kind: 'week', week: 3 },
        firstMonth: '2026-12',
        lastMonth: null,
      }),
    );
    await first.bills.markPaid({
      billId: bill.id,
      period: '2026-12',
      paidOn: '2026-12-10',
      amountCents: null,
    });
    await first.close();

    const second = await createAppServices(filename);
    const calendar = await second.bills.getCalendar({ month: '2026-12', today: '2026-12-17' });
    await second.close();

    expect(calendar.map((entry) => [entry.bill, entry.dueOn, entry.status])).toStrictEqual([
      [bill, '2026-12-19', 'paid'],
    ]);
  });
});
