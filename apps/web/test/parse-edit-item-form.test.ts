import {
  ASSIGNED_TO_MAX_LENGTH,
  CategoryIdSchema,
  NOTES_MAX_LENGTH,
  TITLE_MAX_LENGTH,
} from '@personalkanban/shared';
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
      values: {
        title: 'Valid Title',
        notes: 'Valid notes',
        categoryId: '',
        size: '',
        assignedTo: '',
      },
      changes: {
        title: 'Valid Title',
        notes: 'Valid notes',
        categoryId: null,
        size: null,
        assignedTo: null,
      },
    },
    {
      name: 'a title with spaces around it',
      values: {
        title: '    Valid Title     ',
        notes: '',
        categoryId: '',
        size: '',
        assignedTo: '',
      },
      changes: { title: 'Valid Title', notes: '', categoryId: null, size: null, assignedTo: null },
    },
    {
      name: 'a title with tabs and newlines',
      values: {
        title: '  \r\n  Valid Title    \t ',
        notes: '',
        categoryId: '',
        size: '',
        assignedTo: '',
      },
      changes: { title: 'Valid Title', notes: '', categoryId: null, size: null, assignedTo: null },
    },
    {
      name: 'empty notes',
      values: { title: 'Valid Title', notes: '', categoryId: '', size: '', assignedTo: '' },
      changes: { title: 'Valid Title', notes: '', categoryId: null, size: null, assignedTo: null },
    },
    {
      name: 'notes, kept exactly as typed',
      values: {
        title: 'Valid Title',
        notes: '  indented\n\nand spaced  ',
        categoryId: '',
        size: '',
        assignedTo: '',
      },
      changes: {
        title: 'Valid Title',
        notes: '  indented\n\nand spaced  ',
        categoryId: null,
        size: null,
        assignedTo: null,
      },
    },
    {
      name: 'a title at max length',
      values: { title: longestTitle, notes: '', categoryId: '', size: '', assignedTo: '' },
      changes: { title: longestTitle, notes: '', categoryId: null, size: null, assignedTo: null },
    },
    {
      name: 'a padded title at max length',
      values: { title: `  ${longestTitle}  `, notes: '', categoryId: '', size: '', assignedTo: '' },
      changes: { title: longestTitle, notes: '', categoryId: null, size: null, assignedTo: null },
    },
    {
      name: 'notes at max length',
      values: {
        title: 'Valid Title',
        notes: longestNotes,
        categoryId: '',
        size: '',
        assignedTo: '',
      },
      changes: {
        title: 'Valid Title',
        notes: longestNotes,
        categoryId: null,
        size: null,
        assignedTo: null,
      },
    },
    {
      name: 'a chosen category',
      values: {
        title: 'Valid Title',
        notes: '',
        categoryId: 'category-1',
        size: '',
        assignedTo: '',
      },
      changes: {
        title: 'Valid Title',
        notes: '',
        categoryId: CategoryIdSchema.parse('category-1'),
        size: null,
        assignedTo: null,
      },
    },
    {
      name: 'a chosen size',
      values: {
        title: 'Valid Title',
        notes: '',
        categoryId: '',
        size: 'x-large',
        assignedTo: '',
      },
      changes: {
        title: 'Valid Title',
        notes: '',
        categoryId: null,
        size: 'x-large',
        assignedTo: null,
      },
    },
    {
      name: 'a name it is assigned to, trimmed',
      values: { title: 'Valid Title', notes: '', categoryId: '', size: '', assignedTo: ' Sam ' },
      changes: { title: 'Valid Title', notes: '', categoryId: null, size: null, assignedTo: 'Sam' },
    },
    {
      name: 'a blank assigned to box, which takes the name away',
      values: { title: 'Valid Title', notes: '', categoryId: '', size: '', assignedTo: '   ' },
      changes: { title: 'Valid Title', notes: '', categoryId: null, size: null, assignedTo: null },
    },
    {
      name: 'no size, which takes the size away',
      values: { title: 'Valid Title', notes: '', categoryId: '', size: '', assignedTo: '' },
      changes: { title: 'Valid Title', notes: '', categoryId: null, size: null, assignedTo: null },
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
      values: { title: '', notes: '', categoryId: '', size: '', assignedTo: '' },
      message: titleRequired,
    },
    {
      name: 'a whitespace-only title',
      values: { title: ' \t\r\n ', notes: '', categoryId: '', size: '', assignedTo: '' },
      message: titleRequired,
    },
    {
      name: 'a title over max length',
      values: { title: `${longestTitle}a`, notes: '', categoryId: '', size: '', assignedTo: '' },
      message: titleTooLong,
    },
    {
      name: 'notes over max length',
      values: {
        title: 'Valid Title',
        notes: `${longestNotes}a`,
        categoryId: '',
        size: '',
        assignedTo: '',
      },
      message: notesTooLong,
    },
    {
      name: 'a blank title before long notes',
      values: { title: '', notes: `${longestNotes}a`, categoryId: '', size: '', assignedTo: '' },
      message: titleRequired,
    },
    {
      name: 'a long title before long notes',
      values: {
        title: `${longestTitle}a`,
        notes: `${longestNotes}a`,
        categoryId: '',
        size: '',
        assignedTo: '',
      },
      message: titleTooLong,
    },
    {
      name: 'an unknown size',
      values: { title: 'Valid Title', notes: '', categoryId: '', size: 'huge', assignedTo: '' },
      message: 'Choose a size',
    },
    {
      name: 'an assigned to that is too long',
      values: {
        title: 'Valid Title',
        notes: '',
        categoryId: '',
        size: '',
        assignedTo: 'a'.repeat(ASSIGNED_TO_MAX_LENGTH + 1),
      },
      message: `Assigned to must be ${String(ASSIGNED_TO_MAX_LENGTH)} characters or fewer`,
    },
    {
      name: 'long notes before an unknown size',
      values: {
        title: 'Valid Title',
        notes: `${longestNotes}a`,
        categoryId: '',
        size: 'huge',
        assignedTo: '',
      },
      message: notesTooLong,
    },
  ];

  it.each(rejectedCases)('rejects $name', ({ values, message }) => {
    const result = parseEditItemForm(values);
    expect(result).toStrictEqual({ success: false, message });
  });
});
