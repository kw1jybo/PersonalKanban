import type { BillEntry, IsoDate, Month } from '@personalkanban/shared';
import { dateLabel, dayOfMonth, monthGrid, monthLabel, WEEKDAY_NAMES } from './bill-dates';
import { STATUS_LABELS } from './bill-labels';

interface BillCalendarProps {
  month: Month;
  /** Every time a bill is due in the month. */
  entries: readonly BillEntry[];
  today: IsoDate;
  selectedDay: IsoDate | undefined;
  onSelectDay: (day: IsoDate) => void;
}

const VISUALLY_HIDDEN = {
  position: 'absolute',
  width: 1,
  height: 1,
  overflow: 'hidden',
  clip: 'rect(0 0 0 0)',
  whiteSpace: 'nowrap',
} as const;

const CELL_STYLE = {
  border: '1px solid #ccc',
  verticalAlign: 'top',
  height: '5.5rem',
  width: '14%',
  padding: '0.25rem',
} as const;

/** The month as a table of days, with each bill on the day it is due. Choosing a day or a bill selects the day. */
export function BillCalendar({
  month,
  entries,
  today,
  selectedDay,
  onSelectDay,
}: BillCalendarProps) {
  return (
    <table style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed' }}>
      {/* The month is shown above the table, so this is only for screen readers. */}
      <caption style={VISUALLY_HIDDEN}>{monthLabel(month)}</caption>
      <thead>
        <tr>
          {WEEKDAY_NAMES.map((name) => (
            <th key={name} scope="col">
              {name.slice(0, 3)}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {monthGrid(month).map((week) => (
          <tr key={week.find((day) => day !== null) ?? 'empty'}>
            {week.map((day, position) => {
              if (day === null) {
                // Its position in the row is its place, and it never moves.
                return <td key={`blank-${String(position)}`} style={CELL_STYLE} />;
              }
              const onDay = entries.filter((entry) => entry.dueOn === day);
              return (
                <td
                  key={day}
                  style={{
                    ...CELL_STYLE,
                    background: day === selectedDay ? '#eef4ff' : undefined,
                    outline: day === today ? '2px solid #3b6fd4' : undefined,
                    outlineOffset: -2,
                  }}
                >
                  <button
                    type="button"
                    onClick={() => {
                      onSelectDay(day);
                    }}
                    aria-pressed={day === selectedDay}
                    aria-label={`Show ${dateLabel(day)}`}
                    style={{ border: 'none', background: 'none', fontWeight: 'bold' }}
                  >
                    {dayOfMonth(day)}
                  </button>
                  {onDay.map((entry) => (
                    <button
                      key={`${entry.bill.id}-${entry.period}`}
                      type="button"
                      onClick={() => {
                        onSelectDay(day);
                      }}
                      aria-label={`${entry.bill.name}, ${STATUS_LABELS[entry.status].label}, ${dateLabel(day)}`}
                      style={{
                        display: 'block',
                        width: '100%',
                        textAlign: 'left',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      <span aria-hidden="true">{STATUS_LABELS[entry.status].symbol}</span>{' '}
                      {entry.bill.name}
                    </button>
                  ))}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
