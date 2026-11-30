import {
  CreateWorkItemInputSchema,
  TITLE_MAX_LENGTH,
  type CreateWorkItemInput,
} from '@personalkanban/shared';

export interface AddItemFormValues {
  title: string;
  state: string;
}

export type AddItemFormResult =
  { success: true; input: CreateWorkItemInput } | { success: false; message: string };

const TITLE_REQUIRED_MESSAGE = 'Enter a title';
const TITLE_TOO_LONG_MESSAGE = `Title must be ${String(TITLE_MAX_LENGTH)} characters or fewer`;
const STATE_INVALID_MESSAGE = 'Choose a column';

// The schema in `shared` owns the rules; this only turns its failure into one message for the form.
export function parseAddItemForm(values: AddItemFormValues): AddItemFormResult {
  const parsed = CreateWorkItemInputSchema.safeParse(values);
  if (parsed.success) {
    return { success: true, input: parsed.data };
  }

  const titleIssue = parsed.error.issues.find((issue) => issue.path[0] === 'title');
  if (titleIssue) {
    const message = titleIssue.code === 'too_big' ? TITLE_TOO_LONG_MESSAGE : TITLE_REQUIRED_MESSAGE;
    return { success: false, message };
  }
  return { success: false, message: STATE_INVALID_MESSAGE };
}
