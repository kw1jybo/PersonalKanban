import { BillIdSchema } from '@personalkanban/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { BillRepository } from '../src/bill-repository';
import * as th from './test-fixtures';

/** A fresh, empty repository for one test, and how to clean up after it. */
export interface BillRepositoryUnderTest {
  repository: BillRepository;
  dispose?: () => Promise<void>;
}

export function describeBillRepository(
  name: string,
  makeRepository: () => Promise<BillRepositoryUnderTest>,
): void {
  describe(name, () => {
    let repository: BillRepository;
    let dispose: (() => Promise<void>) | undefined;

    beforeEach(async () => {
      const made = await makeRepository();
      repository = made.repository;
      dispose = made.dispose;
    });

    afterEach(async () => {
      await dispose?.();
    });

    const rent = th.makeBill();
    // Every kind of due, so that each has to survive being stored.
    const gym = th.makeBill({
      id: 'bill-2',
      name: 'Gym',
      amountCents: 4500,
      notes: 'Pays on the card',
      frequency: 'quarterly',
      due: { kind: 'week', week: 'last' },
      firstMonth: '2026-03',
      lastMonth: '2027-03',
    });
    const bins = th.makeBill({
      id: 'bill-3',
      name: 'Bins',
      frequency: 'weekly',
      due: { kind: 'weekday', weekday: 4 },
    });

    it('returns saved bills from get and list, whatever they are due by', async () => {
      await repository.save(rent);
      await repository.save(gym);
      await repository.save(bins);

      const found = await Promise.all([rent, gym, bins].map((bill) => repository.get(bill.id)));
      const listed = await repository.list();

      expect(found).toStrictEqual([rent, gym, bins]);
      expect(listed).toStrictEqual([rent, gym, bins]);
    });

    it('returns undefined from get for an unknown id', async () => {
      const found = await repository.get(BillIdSchema.parse('unknown'));

      expect(found).toBeUndefined();
    });

    it('replaces a bill saved twice with the same id', async () => {
      await repository.save(rent);
      const changed = th.makeBill({ name: 'Mortgage', due: { kind: 'week', week: 2 } });

      await repository.save(changed);

      const listed = await repository.list();
      expect(listed).toStrictEqual([changed]);
    });

    it('removes the one bill it deletes, and says whether there was one', async () => {
      await repository.save(rent);
      await repository.save(gym);

      const first = await repository.delete(rent.id);
      const again = await repository.delete(rent.id);

      const listed = await repository.list();
      expect([first, again]).toStrictEqual([true, false]);
      expect(listed).toStrictEqual([gym]);
    });

    it('does not change a stored bill when a returned one is changed', async () => {
      await repository.save(rent);

      const fetched = await repository.get(rent.id);
      for (const bill of [...(await repository.list()), ...(fetched ? [fetched] : [])]) {
        bill.name = 'Changed';
        bill.due = { kind: 'day', day: 1 };
      }

      const listed = await repository.list();
      expect(listed).toStrictEqual([rent]);
    });
  });
}
