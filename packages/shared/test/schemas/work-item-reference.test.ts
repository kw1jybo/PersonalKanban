import { describe, expect, it } from 'vitest';
import { formatItemNumber, WorkItemNumberSchema, WorkItemReferenceSchema } from '../../src/index';

describe('formatItemNumber', () => {
  it('names an item by its board number', () => {
    const result = formatItemNumber(WorkItemNumberSchema.parse(12));

    expect(result).toBe('PK-12');
  });
});

describe('WorkItemReferenceSchema', () => {
  it.each([
    { sent: 'PK-12', meaning: { boardNumber: 12 } },
    { sent: 'pk-3', meaning: { boardNumber: 3 } },
    { sent: 'PK-007', meaning: { boardNumber: 7 } },
    { sent: '3f2b8c1e-9d4a-4f6e-8a21-5c7d9e0b1a23', meaning: undefined },
    // Not possible names, so they are looked up as ids, and found to be nobody's.
    { sent: 'PK-0', meaning: undefined },
    { sent: 'PK-99999999999999999999', meaning: undefined },
    { sent: 'PK-1.5', meaning: undefined },
    { sent: 'XPK-1', meaning: undefined },
    { sent: '12', meaning: undefined },
  ])('reads "$sent"', ({ sent, meaning }) => {
    const result = WorkItemReferenceSchema.parse(sent);

    // `undefined` above stands for "the text itself, as an id".
    expect(result).toStrictEqual(meaning ?? { id: sent });
  });

  it('refuses an empty string', () => {
    const result = WorkItemReferenceSchema.safeParse('');

    expect(result.success).toBe(false);
  });
});
