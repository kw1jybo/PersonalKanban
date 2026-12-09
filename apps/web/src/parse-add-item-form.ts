import { CreateWorkItemInputSchema, type CreateWorkItemInput } from '@personalkanban/shared';
import { categoryIdFrom } from './category-select-value';
import { titleMessage } from './form-messages';

export interface AddItemFormValues {
  title: string;
  state: string;
  /** `''` for none, which is what a `<select>` can hold. */
  categoryId: string;
}

export type AddItemFormResult =
  { success: true; input: CreateWorkItemInput } | { success: false; message: string };

const STATE_INVALID_MESSAGE = 'Choose a column';

// The schema in `shared` owns the rules; this only turns its failure into one message for the form.
export function parseAddItemForm(values: AddItemFormValues): AddItemFormResult {
  const parsed = CreateWorkItemInputSchema.safeParse({
    ...values,
    categoryId: categoryIdFrom(values.categoryId),
  });
  if (parsed.success) {
    return { success: true, input: parsed.data };
  }

  const titleIssue = parsed.error.issues.find((issue) => issue.path[0] === 'title');
  if (titleIssue) {
    return { success: false, message: titleMessage(titleIssue.code) };
  }
  return { success: false, message: STATE_INVALID_MESSAGE };
}
