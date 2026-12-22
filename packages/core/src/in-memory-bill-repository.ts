import type { Bill, BillId } from '@personalkanban/shared';
import type { BillRepository } from './bill-repository';

/** A copy, so that changing one that was returned does not change the one stored. */
function copyOf(bill: Bill): Bill {
  return { ...bill, due: { ...bill.due } };
}

export class InMemoryBillRepository implements BillRepository {
  private readonly bills = new Map<BillId, Bill>();

  list(): Promise<Bill[]> {
    return Promise.resolve([...this.bills.values()].map((bill) => copyOf(bill)));
  }

  get(id: BillId): Promise<Bill | undefined> {
    const bill = this.bills.get(id);
    return Promise.resolve(bill === undefined ? undefined : copyOf(bill));
  }

  save(bill: Bill): Promise<void> {
    this.bills.set(bill.id, copyOf(bill));
    return Promise.resolve();
  }

  delete(id: BillId): Promise<boolean> {
    return Promise.resolve(this.bills.delete(id));
  }
}
