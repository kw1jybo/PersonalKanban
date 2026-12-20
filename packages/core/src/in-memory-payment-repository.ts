import type { BillId, BillPeriod, Payment } from '@personalkanban/shared';
import type { PaymentRepository } from './payment-repository';

function keyOf(billId: BillId, period: BillPeriod): string {
  return `${billId}|${period}`;
}

export class InMemoryPaymentRepository implements PaymentRepository {
  private readonly payments = new Map<string, Payment>();

  list(): Promise<Payment[]> {
    return Promise.resolve([...this.payments.values()].map((payment) => ({ ...payment })));
  }

  get(billId: BillId, period: BillPeriod): Promise<Payment | undefined> {
    const payment = this.payments.get(keyOf(billId, period));
    return Promise.resolve(payment === undefined ? undefined : { ...payment });
  }

  save(payment: Payment): Promise<void> {
    this.payments.set(keyOf(payment.billId, payment.period), { ...payment });
    return Promise.resolve();
  }

  delete(billId: BillId, period: BillPeriod): Promise<boolean> {
    return Promise.resolve(this.payments.delete(keyOf(billId, period)));
  }

  deleteForBill(billId: BillId): Promise<void> {
    for (const [key, payment] of this.payments) {
      if (payment.billId === billId) {
        this.payments.delete(key);
      }
    }
    return Promise.resolve();
  }
}
