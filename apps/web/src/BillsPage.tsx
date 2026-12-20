import { addMonths, monthOf } from '@personalkanban/core';
import type { IsoDate } from '@personalkanban/shared';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { BillCalendar } from './BillCalendar';
import { BillEntryCard } from './BillEntryCard';
import { BillList } from './BillList';
import { dateLabel, monthLabel, todayOf } from './bill-dates';
import { useTRPC } from './trpc';

/** What is due and what has been paid, on a calendar. Nothing is paid here: it only records what you did. */
export function BillsPage() {
  const trpc = useTRPC();
  const today = todayOf(new Date());
  const currentMonth = monthOf(today);
  const [month, setMonth] = useState(currentMonth);
  const [selectedDay, setSelectedDay] = useState<IsoDate | undefined>(undefined);
  const calendar = useQuery(trpc.bill.calendar.queryOptions({ month, today }));
  const earlier = useQuery(trpc.bill.earlierUnpaid.queryOptions({ today }));

  const entriesOnDay = calendar.data?.filter((entry) => entry.dueOn === selectedDay) ?? [];

  return (
    <>
      {earlier.isError && <p role="alert">Error: {earlier.error.message}</p>}
      {earlier.data !== undefined && earlier.data.length > 0 && (
        <section aria-labelledby="earlier-unpaid">
          <h2 id="earlier-unpaid">Unpaid from earlier months ({earlier.data.length})</h2>
          <div style={{ display: 'grid', gap: '0.5rem' }}>
            {earlier.data.map((entry) => (
              <BillEntryCard key={`${entry.bill.id}-${entry.period}`} entry={entry} today={today} />
            ))}
          </div>
        </section>
      )}
      <nav
        aria-label="Month"
        style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', margin: '1rem 0' }}
      >
        <button
          type="button"
          aria-label="Previous month"
          onClick={() => {
            setMonth(addMonths(month, -1));
            setSelectedDay(undefined);
          }}
        >
          ‹
        </button>
        <strong>{monthLabel(month)}</strong>
        <button
          type="button"
          aria-label="Next month"
          onClick={() => {
            setMonth(addMonths(month, 1));
            setSelectedDay(undefined);
          }}
        >
          ›
        </button>
        {month !== currentMonth && (
          <button
            type="button"
            onClick={() => {
              setMonth(currentMonth);
              setSelectedDay(undefined);
            }}
          >
            This month
          </button>
        )}
      </nav>
      {calendar.isPending && <p>Loading…</p>}
      {calendar.isError && <p role="alert">Error: {calendar.error.message}</p>}
      {calendar.data !== undefined && (
        <BillCalendar
          month={month}
          entries={calendar.data}
          today={today}
          selectedDay={selectedDay}
          onSelectDay={setSelectedDay}
        />
      )}
      {selectedDay !== undefined && (
        <section aria-labelledby="day-details" style={{ marginTop: '1rem' }}>
          <h2 id="day-details">{dateLabel(selectedDay)}</h2>
          {entriesOnDay.length === 0 ? (
            <p>Nothing is due</p>
          ) : (
            <div style={{ display: 'grid', gap: '0.5rem' }}>
              {entriesOnDay.map((entry) => (
                <BillEntryCard
                  key={`${entry.bill.id}-${entry.period}`}
                  entry={entry}
                  today={today}
                />
              ))}
            </div>
          )}
        </section>
      )}
      <BillList currentMonth={currentMonth} />
    </>
  );
}
