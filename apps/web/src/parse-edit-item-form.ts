import { UpdateWorkItemInputSchema, type UpdateWorkItemInput } from '@personalkanban/shared';
import { categoryIdFrom } from './category-select-value';
import { NOTES_TOO_LONG_MESSAGE, titleMessage } from './form-messages';

export interface EditItemFormValues {
  title: string;
  notes: string;
  /** `''` for none, which is what a `<select>` can hold. */
  categoryId: string;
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
  });
  if (parsed.success) {
    return { success: true, changes: parsed.data };
  }

  // A title problem is reported first, since the title is the first field in the form.
  const titleIssue = parsed.error.issues.find((issue) => issue.path[0] === 'title');
  if (titleIssue) {
    return { success: false, message: titleMessage(titleIssue.code) };
  }
  return { success: false, message: NOTES_TOO_LONG_MESSAGE };
}
