import { CreateWorkItemInputSchema, type CreateWorkItemInput } from '@personalkanban/shared';
import { assignedToFrom } from './assigned-to-value';
import { categoryIdFrom } from './category-select-value';
import { ASSIGNED_TO_TOO_LONG_MESSAGE, SIZE_INVALID_MESSAGE, titleMessage } from './form-messages';
import { sizeFrom } from './size-select-value';

export interface AddItemFormValues {
  title: string;
  state: string;
  /** `''` for none, which is what a `<select>` can hold. */
  categoryId: string;
  /** `''` for none, which is what a `<select>` can hold. */
  size: string;
  /** Empty for no one, which is what a text box can hold. */
  assignedTo: string;
}

export type AddItemFormResult =
  { success: true; input: CreateWorkItemInput } | { success: false; message: string };

const STATE_INVALID_MESSAGE = 'Choose a column';

// The schema in `shared` owns the rules; this only turns its failure into one message for the form.
export function parseAddItemForm(values: AddItemFormValues): AddItemFormResult {
  const parsed = CreateWorkItemInputSchema.safeParse({
    ...values,
    categoryId: categoryIdFrom(values.categoryId),
    size: sizeFrom(values.size),
    assignedTo: assignedToFrom(values.assignedTo),
  });
  if (parsed.success) {
    return { success: true, input: parsed.data };
  }

  // The first problem in the order of the form: title, column, size, then who it is for.
  const failedAt = (field: string) => parsed.error.issues.find((issue) => issue.path[0] === field);
  const titleIssue = failedAt('title');
  if (titleIssue) {
    return { success: false, message: titleMessage(titleIssue.code) };
  }
  if (failedAt('state')) {
    return { success: false, message: STATE_INVALID_MESSAGE };
  }
  if (failedAt('size')) {
    return { success: false, message: SIZE_INVALID_MESSAGE };
  }
  return { success: false, message: ASSIGNED_TO_TOO_LONG_MESSAGE };
}
