import { BILL_NAME_MAX_LENGTH, BillSchema } from '@personalkanban/shared';
import { describe, expect, it } from 'vitest';
import {
  billFormValues,
  emptyBillForm,
  parseBillForm,
  type BillFormValues,
} from '../src/parse-bill-form';

const valid: BillFormValues = {
  name: 'Rent',
  amount: '1200.00',
  notes: '',
  frequency: 'monthly',
  dueMode: 'day',
  day: '15',
  week: '1',
  weekday: '1',
  firstMonth: '2026-12',
  lastMonth: '',
};

describe('parseBillForm', () => {
  it('turns a bill on a day of the month into the input', () => {
    const result = parseBillForm(valid);

    expect(result).toStrictEqual({
      success: true,
      input: {
        name: 'Rent',
        amountCents: 120_000,
        notes: '',
        frequency: 'monthly',
        due: { kind: 'day', day: 15 },
        firstMonth: '2026-12',
        lastMonth: null,
      },
    });
  });

  it.each([
    {
      name: 'a week of the month',
      values: { dueMode: 'week', week: '3' },
      due: { kind: 'week', week: 3 },
    },
    {
      name: 'the last week',
      values: { dueMode: 'week', week: 'last' },
      due: { kind: 'week', week: 'last' },
    },
    {
      name: 'a day of the week, for a weekly bill',
      values: { frequency: 'weekly', weekday: '5' },
      due: { kind: 'weekday', weekday: 5 },
    },
    {
      name: 'a weekly bill, whatever the date and week boxes say',
      values: { frequency: 'weekly', weekday: '0', dueMode: 'week', day: '99' },
      due: { kind: 'weekday', weekday: 0 },
    },
  ])('takes $name', ({ values, due }) => {
    const result = parseBillForm({ ...valid, ...values });

    expect(result).toMatchObject({ success: true, input: { due } });
  });

  it('leaves the amount unknown when the box is empty', () => {
    const result = parseBillForm({ ...valid, amount: '' });

    expect(result).toMatchObject({ success: true, input: { amountCents: null } });
  });

  it('trims the name and keeps the last month', () => {
    const result = parseBillForm({ ...valid, name: '  Rent  ', lastMonth: '2027-03' });

    expect(result).toMatchObject({ success: true, input: { name: 'Rent', lastMonth: '2027-03' } });
  });

  it.each([
    { name: 'an empty name', values: { name: '' }, message: 'Enter a name' },
    { name: 'a blank name', values: { name: '   ' }, message: 'Enter a name' },
    {
      name: 'a long name',
      values: { name: 'a'.repeat(BILL_NAME_MAX_LENGTH + 1) },
      message: `Name must be ${String(BILL_NAME_MAX_LENGTH)} characters or fewer`,
    },
    {
      name: 'an amount that is not a number',
      values: { amount: 'lots' },
      message: 'Enter an amount such as 12.50, or leave it empty',
    },
    {
      name: 'an amount that is too large',
      values: { amount: '999999999999' },
      message: 'Enter an amount such as 12.50, or leave it empty',
    },
    { name: 'no day', values: { day: '' }, message: 'Enter a day of the month from 1 to 31' },
    { name: 'day 0', values: { day: '0' }, message: 'Enter a day of the month from 1 to 31' },
    { name: 'day 32', values: { day: '32' }, message: 'Enter a day of the month from 1 to 31' },
    {
      name: 'a day that is not a whole number',
      values: { day: '1.5' },
      message: 'Enter a day of the month from 1 to 31',
    },
    { name: 'no first month', values: { firstMonth: '' }, message: 'Choose the first month' },
    {
      name: 'a last month before the first',
      values: { lastMonth: '2026-01' },
      message: 'The last month cannot be before the first',
    },
    {
      name: 'a last month that is not a month',
      values: { lastMonth: 'soon' },
      message: 'Choose the last month, or leave it empty',
    },
    {
      name: 'a frequency that is not one',
      values: { frequency: 'daily' },
      message: 'Choose how often it repeats',
    },
  ])('refuses $name', ({ values, message }) => {
    const result = parseBillForm({ ...valid, ...values });

    expect(result).toStrictEqual({ success: false, message });
  });

  it('reports the first problem in the order of the form', () => {
    const result = parseBillForm({ ...valid, name: '', day: '0', firstMonth: '' });

    expect(result).toStrictEqual({ success: false, message: 'Enter a name' });
  });
});

describe('the form for a new bill', () => {
  it('is monthly from the month given, and is one the parser refuses only for its name', () => {
    const empty = emptyBillForm('2026-12');

    expect(empty).toMatchObject({ frequency: 'monthly', firstMonth: '2026-12', name: '' });
    expect(parseBillForm({ ...empty, name: 'Rent' }).success).toBe(true);
  });
});

describe('billFormValues', () => {
  const base = {
    id: 'bill-1',
    name: 'Gym',
    amountCents: 4550,
    notes: 'Card',
    frequency: 'quarterly',
    due: { kind: 'week', week: 'last' },
    firstMonth: '2026-03',
    lastMonth: '2027-03',
  };

  it.each([
    { name: 'a day', change: { due: { kind: 'day', day: 9 } } },
    { name: 'a week of the month', change: {} },
    {
      name: 'a day of the week',
      change: { frequency: 'weekly', due: { kind: 'weekday', weekday: 6 } },
    },
    { name: 'no amount and no end', change: { amountCents: null, lastMonth: null } },
  ])('gives the form back the same bill for $name', ({ change }) => {
    const bill = BillSchema.parse({ ...base, ...change });

    const result = parseBillForm(billFormValues(bill));

    const { id, ...fields } = bill;
    expect(id).toBe('bill-1');
    expect(result).toStrictEqual({ success: true, input: fields });
  });
});
