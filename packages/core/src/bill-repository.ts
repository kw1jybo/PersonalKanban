import type { Bill, BillId } from '@personalkanban/shared';

export interface BillRepository {
  list(): Promise<Bill[]>;
  get(id: BillId): Promise<Bill | undefined>;
  save(bill: Bill): Promise<void>;
  delete(id: BillId): Promise<boolean>;
}
