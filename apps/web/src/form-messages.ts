import { NOTES_MAX_LENGTH, TITLE_MAX_LENGTH } from '@personalkanban/shared';

// The wording the forms show. The rules themselves live in the schemas in `shared`.

const TITLE_REQUIRED_MESSAGE = 'Enter a title';
const TITLE_TOO_LONG_MESSAGE = `Title must be ${String(TITLE_MAX_LENGTH)} characters or fewer`;
export const NOTES_TOO_LONG_MESSAGE = `Notes must be ${String(NOTES_MAX_LENGTH)} characters or fewer`;
export const SIZE_INVALID_MESSAGE = 'Choose a size';

/** The message for a title that failed validation, chosen by the zod issue code. */
export function titleMessage(issueCode: string): string {
  return issueCode === 'too_big' ? TITLE_TOO_LONG_MESSAGE : TITLE_REQUIRED_MESSAGE;
}
