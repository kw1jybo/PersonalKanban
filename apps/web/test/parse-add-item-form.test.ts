import { TITLE_MAX_LENGTH, WorkItemSizeSchema, WorkItemStateSchema } from '@personalkanban/shared';
import { describe, expect, it } from 'vitest';
import { parseAddItemForm } from '../src/parse-add-item-form';

describe('parseAddItemForm', () => {
  it('returns success with input when values are valid', () => {
    const values = { title: 'Valid Title', state: 'todo', categoryId: '', size: '' };
    const expectedValues = { ...values, notes: '', categoryId: null, size: null }; // notes is added by the schema
    const result = parseAddItemForm(values);
    expect(result).toStrictEqual({ success: true, input: expectedValues });
  });

  it('returns success with input when values are valid, title is trimmed of spaces', () => {
    const values = { title: '    Valid Title     ', state: 'todo', categoryId: '', size: '' };
    const expectedValues = {
      title: 'Valid Title',
      state: 'todo',
      notes: '',
      categoryId: null,
      size: null,
    };
    const result = parseAddItemForm(values);
    expect(result).toStrictEqual({ success: true, input: expectedValues });
  });

  it('returns success with input when values are valid, title is trimmed of other whitespace', () => {
    const values = { title: '  \r\n  Valid Title    \t ', state: 'todo', categoryId: '', size: '' };
    const expectedValues = {
      title: 'Valid Title',
      state: 'todo',
      notes: '',
      categoryId: null,
      size: null,
    };
    const result = parseAddItemForm(values);
    expect(result).toStrictEqual({ success: true, input: expectedValues });
  });

  it('returns success with input when title is maxlength', () => {
    const title = 'a'.repeat(TITLE_MAX_LENGTH);
    const values = { title, state: 'todo', categoryId: '', size: '' };
    const expectedValues = { ...values, notes: '', categoryId: null, size: null }; // notes is added by the schema
    const result = parseAddItemForm(values);
    expect(result).toStrictEqual({ success: true, input: expectedValues });
  });

  it.each(WorkItemStateSchema.options)(
    'returns success with input when state is valid (%s)',
    (state) => {
      const values = { title: 'Valid Title', state, categoryId: '', size: '' };
      const expectedValues = { ...values, notes: '', categoryId: null, size: null };
      const result = parseAddItemForm(values);
      expect(result).toStrictEqual({ success: true, input: expectedValues });
    },
  );

  it('returns success when title is only too long due to whitespace at front and back', () => {
    const expectedTitle = 'a'.repeat(TITLE_MAX_LENGTH);
    const title = '  ' + expectedTitle + '  ';
    const values = { title, state: 'todo', categoryId: '', size: '' };
    const expectedValues = {
      title: expectedTitle,
      state: 'todo',
      notes: '',
      categoryId: null,
      size: null,
    };
    const result = parseAddItemForm(values);
    expect(result).toStrictEqual({ success: true, input: expectedValues });
  });

  it('passes the chosen category on', () => {
    const result = parseAddItemForm({
      title: 'A',
      state: 'todo',
      categoryId: 'category-1',
      size: '',
    });

    expect(result).toStrictEqual({
      success: true,
      input: { title: 'A', state: 'todo', notes: '', categoryId: 'category-1', size: null },
    });
  });

  it.each(WorkItemSizeSchema.options)('passes the chosen size on (%s)', (size) => {
    const result = parseAddItemForm({ title: 'A', state: 'todo', categoryId: '', size });

    expect(result).toStrictEqual({
      success: true,
      input: { title: 'A', state: 'todo', notes: '', categoryId: null, size },
    });
  });

  // failure cases
  it('returns failure with message when title is empty', () => {
    const values = { title: '', state: 'todo', categoryId: '', size: '' };
    const result = parseAddItemForm(values);
    expect(result).toStrictEqual({ success: false, message: 'Enter a title' });
  });

  it('returns failure with message when title is only spaces', () => {
    const values = { title: '     ', state: 'todo', categoryId: '', size: '' };
    const result = parseAddItemForm(values);
    expect(result).toStrictEqual({ success: false, message: 'Enter a title' });
  });

  it('returns failure with message when title is only other whitespace', () => {
    const values = { title: '\t\n\r', state: 'todo', categoryId: '', size: '' };
    const result = parseAddItemForm(values);
    expect(result).toStrictEqual({ success: false, message: 'Enter a title' });
  });

  it('returns failure with message when title is too long', () => {
    const title = 'a'.repeat(TITLE_MAX_LENGTH + 1);
    const values = { title, state: 'todo', categoryId: '', size: '' };
    const result = parseAddItemForm(values);
    expect(result).toStrictEqual({
      success: false,
      message: `Title must be ${String(TITLE_MAX_LENGTH)} characters or fewer`,
    });
  });

  it.each(['', 'invalid-state', '123'] as const)(
    'returns failure with message when state is invalid (%s)',
    (state) => {
      const values = { title: 'Valid Title', state, categoryId: '', size: '' };
      const result = parseAddItemForm(values);
      expect(result).toStrictEqual({ success: false, message: 'Choose a column' });
    },
  );

  it.each(['huge', 'XL', '123'])(
    'returns failure with message when size is invalid (%s)',
    (size) => {
      const values = { title: 'Valid Title', state: 'todo', categoryId: '', size };
      const result = parseAddItemForm(values);
      expect(result).toStrictEqual({ success: false, message: 'Choose a size' });
    },
  );

  it('reports an invalid state before an invalid size', () => {
    const values = { title: 'Valid Title', state: 'invalid-state', categoryId: '', size: 'huge' };
    const result = parseAddItemForm(values);
    expect(result).toStrictEqual({ success: false, message: 'Choose a column' });
  });

  it('returns failure with message when title is empty and state is invalid', () => {
    const values = { title: '', state: 'invalid-state', categoryId: '', size: '' };
    const result = parseAddItemForm(values);
    expect(result).toStrictEqual({ success: false, message: 'Enter a title' });
  });
});
