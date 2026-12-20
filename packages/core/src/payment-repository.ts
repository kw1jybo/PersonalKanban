import type { BillId, BillPeriod, Payment } from '@personalkanban/shared';

/** What has been paid: one payment for each bill and period. */
export interface PaymentRepository {
  list(): Promise<Payment[]>;
  get(billId: BillId, period: BillPeriod): Promise<Payment | undefined>;
  /** Replaces the payment for the same bill and period, if there is one. */
  save(payment: Payment): Promise<void>;
  /** Says whether there was a payment to remove. */
  delete(billId: BillId, period: BillPeriod): Promise<boolean>;
  deleteForBill(billId: BillId): Promise<void>;
}
