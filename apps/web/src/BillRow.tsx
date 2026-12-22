import type { Bill } from '@personalkanban/shared';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { BillForm } from './BillForm';
import { monthLabel } from './bill-dates';
import { describeSchedule } from './bill-labels';
import { formatMoney } from './money';
import { billFormValues } from './parse-bill-form';
import { useTRPC } from './trpc';
import { useRefreshBills } from './use-refresh-bills';

/** One bill in the list of all of them, to change or to remove. */
export function BillRow({ bill }: { bill: Bill }) {
  const trpc = useTRPC();
  const refreshBills = useRefreshBills();
  const [mode, setMode] = useState<'show' | 'edit' | 'confirm-delete'>('show');
  const updateBill = useMutation(
    trpc.bill.update.mutationOptions({
      onSuccess: async () => {
        await refreshBills();
        setMode('show');
      },
    }),
  );
  const deleteBill = useMutation(
    trpc.bill.delete.mutationOptions({ onSuccess: () => refreshBills() }),
  );

  return (
    <>
      {mode === 'edit' ? (
        <BillForm
          initial={billFormValues(bill)}
          submitLabel="Save"
          isSaving={updateBill.isPending}
          onSave={(input) => {
            updateBill.mutate({ id: bill.id, ...input });
          }}
          onCancel={() => {
            updateBill.reset();
            setMode('show');
          }}
        />
      ) : (
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.5rem' }}>
          <span style={{ marginRight: 'auto' }}>
            <strong>{bill.name}</strong> · {describeSchedule(bill)} ·{' '}
            {bill.amountCents === null ? 'no amount set' : formatMoney(bill.amountCents)} · from{' '}
            {monthLabel(bill.firstMonth)}
            {bill.lastMonth !== null && ` to ${monthLabel(bill.lastMonth)}`}
          </span>
          {mode === 'confirm-delete' ? (
            <>
              <span>Delete this bill and everything paid on it?</span>
              <button
                type="button"
                // The safe choice gets the focus that the Delete button had.
                autoFocus
                onClick={() => {
                  setMode('show');
                }}
                disabled={deleteBill.isPending}
                aria-label={`Cancel deleting ${bill.name}`}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  deleteBill.mutate({ id: bill.id });
                }}
                disabled={deleteBill.isPending}
                aria-label={`Yes, delete ${bill.name}`}
              >
                Yes, delete
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  setMode('edit');
                }}
                aria-label={`Edit ${bill.name}`}
              >
                Edit
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('confirm-delete');
                }}
                aria-label={`Delete ${bill.name}`}
              >
                Delete
              </button>
            </>
          )}
        </div>
      )}
      {updateBill.isError && <p role="alert">Error: {updateBill.error.message}</p>}
      {deleteBill.isError && <p role="alert">Error: {deleteBill.error.message}</p>}
    </>
  );
}
