import type { Month } from '@personalkanban/shared';
import { useMutation, useQuery } from '@tanstack/react-query';
import { BillForm } from './BillForm';
import { BillRow } from './BillRow';
import { emptyBillForm } from './parse-bill-form';
import { useTRPC } from './trpc';
import { useRefreshBills } from './use-refresh-bills';

/** Every bill, to add one and to change or remove one, including the bills that are not due this month. */
export function BillList({ currentMonth }: { currentMonth: Month }) {
  const trpc = useTRPC();
  const refreshBills = useRefreshBills();
  const bills = useQuery(trpc.bill.list.queryOptions());
  const createBill = useMutation(trpc.bill.create.mutationOptions());

  if (bills.isPending) {
    return <p>Loading…</p>;
  }
  if (bills.isError) {
    return <p role="alert">Error: {bills.error.message}</p>;
  }

  return (
    <section aria-labelledby="your-bills">
      <h2 id="your-bills">Your bills</h2>
      <BillForm
        initial={emptyBillForm(currentMonth)}
        submitLabel="Add bill"
        isSaving={createBill.isPending}
        onSave={(input, reset) => {
          createBill.mutate(input, {
            onSuccess: () => {
              reset();
              void refreshBills();
            },
          });
        }}
      />
      {createBill.isError && <p role="alert">Error: {createBill.error.message}</p>}
      {bills.data.length === 0 ? (
        <p>No bills yet</p>
      ) : (
        <ul style={{ listStyle: 'none', padding: 0, display: 'grid', gap: '0.5rem' }}>
          {bills.data.map((bill) => (
            <li
              key={bill.id}
              style={{ border: '1px solid #ccc', borderRadius: 4, padding: '0.5rem' }}
            >
              <BillRow bill={bill} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
