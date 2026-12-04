import { NOTES_MAX_LENGTH, TITLE_MAX_LENGTH } from '@personalkanban/shared';
import { describe, expect, it } from 'vitest';
import {
  parseEditItemForm,
  type EditItemFormValues,
  type WorkItemChanges,
} from '../src/parse-edit-item-form';

describe('parseEditItemForm', () => {
  const longestTitle = 'a'.repeat(TITLE_MAX_LENGTH);
  const longestNotes = 'a'.repeat(NOTES_MAX_LENGTH);

  interface AcceptedCase {
    name: string;
    values: EditItemFormValues;
    changes: WorkItemChanges;
  }

  const acceptedCases: AcceptedCase[] = [
    {
      name: 'a title and notes',
      values: { title: 'Valid Title', notes: 'Valid notes' },
      changes: { title: 'Valid Title', notes: 'Valid notes' },
    },
    {
      name: 'a title with spaces around it',
      values: { title: '    Valid Title     ', notes: '' },
      changes: { title: 'Valid Title', notes: '' },
    },
    {
      name: 'a title with tabs and newlines',
      values: { title: '  \r\n  Valid Title    \t ', notes: '' },
      changes: { title: 'Valid Title', notes: '' },
    },
    {
      name: 'empty notes',
      values: { title: 'Valid Title', notes: '' },
      changes: { title: 'Valid Title', notes: '' },
    },
    {
      name: 'notes, kept exactly as typed',
      values: { title: 'Valid Title', notes: '  indented\n\nand spaced  ' },
      changes: { title: 'Valid Title', notes: '  indented\n\nand spaced  ' },
    },
    {
      name: 'a title at max length',
      values: { title: longestTitle, notes: '' },
      changes: { title: longestTitle, notes: '' },
    },
    {
      name: 'a padded title at max length',
      values: { title: `  ${longestTitle}  `, notes: '' },
      changes: { title: longestTitle, notes: '' },
    },
    {
      name: 'notes at max length',
      values: { title: 'Valid Title', notes: longestNotes },
      changes: { title: 'Valid Title', notes: longestNotes },
    },
  ];

  it.each(acceptedCases)('accepts $name', ({ values, changes }) => {
    const result = parseEditItemForm(values);
    expect(result).toStrictEqual({ success: true, changes });
  });

  // failure cases

  const titleRequired = 'Enter a title';
  const titleTooLong = `Title must be ${String(TITLE_MAX_LENGTH)} characters or fewer`;
  const notesTooLong = `Notes must be ${String(NOTES_MAX_LENGTH)} characters or fewer`;

  interface RejectedCase {
    name: string;
    values: EditItemFormValues;
    message: string;
  }

  const rejectedCases: RejectedCase[] = [
    {
      name: 'an empty title',
      values: { title: '', notes: '' },
      message: titleRequired,
    },
    {
      name: 'a whitespace-only title',
      values: { title: ' \t\r\n ', notes: '' },
      message: titleRequired,
    },
    {
      name: 'a title over max length',
      values: { title: `${longestTitle}a`, notes: '' },
      message: titleTooLong,
    },
    {
      name: 'notes over max length',
      values: { title: 'Valid Title', notes: `${longestNotes}a` },
      message: notesTooLong,
    },
    {
      name: 'a blank title before long notes',
      values: { title: '', notes: `${longestNotes}a` },
      message: titleRequired,
    },
    {
      name: 'a long title before long notes',
      values: { title: `${longestTitle}a`, notes: `${longestNotes}a` },
      message: titleTooLong,
    },
  ];

  it.each(rejectedCases)('rejects $name', ({ values, message }) => {
    const result = parseEditItemForm(values);
    expect(result).toStrictEqual({ success: false, message });
  });
});
