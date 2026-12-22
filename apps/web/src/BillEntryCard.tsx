import type { BillEntry } from '@personalkanban/shared';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { dateLabel, periodLabel } from './bill-dates';
import { describeSchedule, STATUS_LABELS } from './bill-labels';
import { centsToText, formatMoney, parseAmount } from './money';
import { useTRPC } from './trpc';
import { useRefreshBills } from './use-refresh-bills';

const AMOUNT_INVALID_MESSAGE = 'Enter an amount such as 12.50, or leave it empty';

interface BillEntryCardProps {
  entry: BillEntry;
  /** The day it is, which a payment is recorded on. */
  today: string;
}

/** One time a bill is due, with what it is and the buttons to mark it paid or to undo that. */
export function BillEntryCard({ entry, today }: BillEntryCardProps) {
  const trpc = useTRPC();
  const refreshBills = useRefreshBills();
  const { bill, payment, status } = entry;
  // What it should cost is offered, so that a bill of a known amount is one click.
  const [amount, setAmount] = useState(centsToText(bill.amountCents));
  const [amountError, setAmountError] = useState<string | undefined>(undefined);
  const markPaid = useMutation(
    trpc.bill.markPaid.mutationOptions({ onSuccess: () => refreshBills() }),
  );
  const undoPaid = useMutation(
    trpc.bill.undoPaid.mutationOptions({ onSuccess: () => refreshBills() }),
  );
  const { symbol, label } = STATUS_LABELS[status];

  const handleMarkPaid = () => {
    const parsed = parseAmount(amount);
    if (!parsed.success) {
      setAmountError(AMOUNT_INVALID_MESSAGE);
      return;
    }
    setAmountError(undefined);
    markPaid.mutate({
      billId: bill.id,
      period: entry.period,
      paidOn: today,
      amountCents: parsed.cents,
    });
  };

  return (
    <article
      style={{
        display: 'grid',
        gap: '0.25rem',
        border: '1px solid #ccc',
        borderRadius: 4,
        padding: '0.5rem',
      }}
    >
      <strong>
        <span aria-hidden="true">{symbol}</span> {bill.name} — {label}
      </strong>
      <span>
        Due {dateLabel(entry.dueOn)} · {describeSchedule(bill)} · for {periodLabel(entry.period)}
      </span>
      <span>
        {bill.amountCents === null ? 'No amount set' : `Expected ${formatMoney(bill.amountCents)}`}
      </span>
      {bill.notes !== '' && <span style={{ whiteSpace: 'pre-wrap' }}>{bill.notes}</span>}
      {payment === null ? (
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.5rem' }}>
          <input
            value={amount}
            inputMode="decimal"
            placeholder="Amount paid"
            aria-label={`Amount paid for ${bill.name}`}
            style={{ width: '8rem' }}
            onChange={(e) => {
              setAmount(e.target.value);
            }}
          />
          <button
            type="button"
            onClick={handleMarkPaid}
            disabled={markPaid.isPending}
            aria-label={`Mark ${bill.name} paid for ${periodLabel(entry.period)}`}
          >
            Mark paid
          </button>
        </div>
      ) : (
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.5rem' }}>
          <span>
            Paid {dateLabel(payment.paidOn)}
            {payment.amountCents === null ? '' : `, ${formatMoney(payment.amountCents)}`}
          </span>
          <button
            type="button"
            onClick={() => {
              undoPaid.mutate({ billId: bill.id, period: entry.period });
            }}
            disabled={undoPaid.isPending}
            aria-label={`Undo payment of ${bill.name} for ${periodLabel(entry.period)}`}
          >
            Undo
          </button>
        </div>
      )}
      {amountError && <p role="alert">{amountError}</p>}
      {markPaid.isError && <p role="alert">Error: {markPaid.error.message}</p>}
      {undoPaid.isError && <p role="alert">Error: {undoPaid.error.message}</p>}
    </article>
  );
}
