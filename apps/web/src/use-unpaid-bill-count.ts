import { monthOf } from '@personalkanban/core';
import { useQuery } from '@tanstack/react-query';
import { todayOf } from './bill-dates';
import { useTRPC } from './trpc';
import { countUnpaid } from './unpaid-count';

/**
 * How many bills of this month are unpaid, for the tab. It is always this month, whichever month the Bills
 * page is showing. Zero until the answer arrives.
 */
export function useUnpaidBillCount(): number {
  const trpc = useTRPC();
  const today = todayOf(new Date());
  const calendar = useQuery(trpc.bill.calendar.queryOptions({ month: monthOf(today), today }));
  return calendar.data === undefined ? 0 : countUnpaid(calendar.data);
}
