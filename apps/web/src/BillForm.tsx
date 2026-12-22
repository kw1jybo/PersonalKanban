import { BillFrequencySchema, type CreateBillInput } from '@personalkanban/shared';
import { useId, useState, type ReactNode, type SubmitEvent } from 'react';
import { WEEKDAY_NAMES } from './bill-dates';
import { FREQUENCY_LABELS, ordinal } from './bill-labels';
import { parseBillForm, type BillFormValues } from './parse-bill-form';

const WEEKS = ['1', '2', '3', '4', 'last'] as const;

interface BillFormProps {
  initial: BillFormValues;
  submitLabel: string;
  isSaving: boolean;
  /** `reset` puts the form back to `initial`. */
  onSave: (input: CreateBillInput, reset: () => void) => void;
  onCancel?: () => void;
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label style={{ display: 'grid', gap: '0.25rem' }}>
      <span>{label}</span>
      {children}
    </label>
  );
}

/** Everything about a bill, for adding one and for changing one. */
export function BillForm({ initial, submitLabel, isSaving, onSave, onCancel }: BillFormProps) {
  const [values, setValues] = useState(initial);
  const [formError, setFormError] = useState<string | undefined>(undefined);
  // Radio buttons with one `name` are one choice, so each form on the page needs its own.
  const radioGroup = useId();

  const change = (field: keyof BillFormValues) => (value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
  };

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const result = parseBillForm(values);
    if (!result.success) {
      setFormError(result.message);
      return;
    }
    setFormError(undefined);
    onSave(result.input, () => {
      setValues(initial);
    });
  };

  const isWeekly = values.frequency === 'weekly';

  return (
    <form
      onSubmit={handleSubmit}
      style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'end', gap: '0.75rem' }}
    >
      <Field label="Name">
        <input
          value={values.name}
          onChange={(e) => {
            change('name')(e.target.value);
          }}
        />
      </Field>
      <Field label="Amount (optional)">
        <input
          value={values.amount}
          inputMode="decimal"
          placeholder="0.00"
          onChange={(e) => {
            change('amount')(e.target.value);
          }}
        />
      </Field>
      <Field label="How often">
        <select
          value={values.frequency}
          onChange={(e) => {
            change('frequency')(e.target.value);
          }}
        >
          {BillFrequencySchema.options.map((option) => (
            <option key={option} value={option}>
              {FREQUENCY_LABELS[option]}
            </option>
          ))}
        </select>
      </Field>
      {isWeekly ? (
        <Field label="Day of the week">
          <select
            value={values.weekday}
            onChange={(e) => {
              change('weekday')(e.target.value);
            }}
          >
            {WEEKDAY_NAMES.map((name, weekday) => (
              <option key={name} value={String(weekday)}>
                {name}
              </option>
            ))}
          </select>
        </Field>
      ) : (
        <fieldset style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
          <legend>Due</legend>
          <label>
            <input
              type="radio"
              name={radioGroup}
              checked={values.dueMode === 'day'}
              onChange={() => {
                change('dueMode')('day');
              }}
            />{' '}
            On the day
          </label>
          <input
            type="number"
            min={1}
            max={31}
            value={values.day}
            disabled={values.dueMode !== 'day'}
            aria-label="Day of the month"
            style={{ width: '4rem' }}
            onChange={(e) => {
              change('day')(e.target.value);
            }}
          />
          <label>
            <input
              type="radio"
              name={radioGroup}
              checked={values.dueMode === 'week'}
              onChange={() => {
                change('dueMode')('week');
              }}
            />{' '}
            In the week
          </label>
          <select
            value={values.week}
            disabled={values.dueMode !== 'week'}
            aria-label="Week of the month"
            onChange={(e) => {
              change('week')(e.target.value);
            }}
          >
            {WEEKS.map((week) => (
              <option key={week} value={week}>
                {week === 'last' ? 'Last' : ordinal(Number(week))}
              </option>
            ))}
          </select>
        </fieldset>
      )}
      <Field label="First month">
        <input
          type="month"
          value={values.firstMonth}
          onChange={(e) => {
            change('firstMonth')(e.target.value);
          }}
        />
      </Field>
      <Field label="Last month (optional)">
        <input
          type="month"
          value={values.lastMonth}
          onChange={(e) => {
            change('lastMonth')(e.target.value);
          }}
        />
      </Field>
      <Field label="Notes">
        <textarea
          value={values.notes}
          rows={1}
          onChange={(e) => {
            change('notes')(e.target.value);
          }}
        />
      </Field>
      <button type="submit" disabled={isSaving}>
        {submitLabel}
      </button>
      {onCancel && (
        <button type="button" onClick={onCancel} disabled={isSaving}>
          Cancel
        </button>
      )}
      {formError && <p role="alert">{formError}</p>}
    </form>
  );
}
