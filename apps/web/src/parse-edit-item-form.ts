import { UpdateWorkItemInputSchema, type UpdateWorkItemInput } from '@personalkanban/shared';
import { categoryIdFrom } from './category-select-value';
import { NOTES_TOO_LONG_MESSAGE, SIZE_INVALID_MESSAGE, titleMessage } from './form-messages';
import { sizeFrom } from './size-select-value';

export interface EditItemFormValues {
  title: string;
  notes: string;
  /** `''` for none, which is what a `<select>` can hold. */
  categoryId: string;
  /** `''` for none, which is what a `<select>` can hold. */
  size: string;
}

/** What the edit form can change. The card already knows the id and adds it when saving. */
export type WorkItemChanges = Omit<UpdateWorkItemInput, 'id'>;

export type EditItemFormResult =
  { success: true; changes: WorkItemChanges } | { success: false; message: string };

const WorkItemChangesSchema = UpdateWorkItemInputSchema.omit({ id: true });

// The schema in `shared` owns the rules; this only turns its failure into one message for the form.
export function parseEditItemForm(values: EditItemFormValues): EditItemFormResult {
  const parsed = WorkItemChangesSchema.safeParse({
    ...values,
    categoryId: categoryIdFrom(values.categoryId),
    size: sizeFrom(values.size),
  });
  if (parsed.success) {
    return { success: true, changes: parsed.data };
  }

  // The first problem in the order of the form: title, notes, then size.
  const failedAt = (field: string) => parsed.error.issues.find((issue) => issue.path[0] === field);
  const titleIssue = failedAt('title');
  if (titleIssue) {
    return { success: false, message: titleMessage(titleIssue.code) };
  }
  if (failedAt('notes')) {
    return { success: false, message: NOTES_TOO_LONG_MESSAGE };
  }
  return { success: false, message: SIZE_INVALID_MESSAGE };
}
