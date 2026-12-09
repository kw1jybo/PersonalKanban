import {
  CATEGORY_NAME_MAX_LENGTH,
  CreateCategoryInputSchema,
  type CreateCategoryInput,
} from '@personalkanban/shared';

export interface CategoryFormValues {
  name: string;
  colour: string;
}

export type CategoryFormResult =
  { success: true; input: CreateCategoryInput } | { success: false; message: string };

const NAME_REQUIRED_MESSAGE = 'Enter a name';
const NAME_TOO_LONG_MESSAGE = `Name must be ${String(CATEGORY_NAME_MAX_LENGTH)} characters or fewer`;
const COLOUR_INVALID_MESSAGE = 'Choose a colour';

// The schema in `shared` owns the rules; this only turns its failure into one message for the form.
export function parseCategoryForm(values: CategoryFormValues): CategoryFormResult {
  const parsed = CreateCategoryInputSchema.safeParse(values);
  if (parsed.success) {
    return { success: true, input: parsed.data };
  }

  const nameIssue = parsed.error.issues.find((issue) => issue.path[0] === 'name');
  if (nameIssue) {
    const message = nameIssue.code === 'too_big' ? NAME_TOO_LONG_MESSAGE : NAME_REQUIRED_MESSAGE;
    return { success: false, message };
  }
  return { success: false, message: COLOUR_INVALID_MESSAGE };
}
