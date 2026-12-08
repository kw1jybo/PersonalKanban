import {
  LoginInputSchema,
  PASSWORD_MAX_LENGTH,
  USERNAME_MAX_LENGTH,
  type LoginInput,
} from '@personalkanban/shared';

export interface LoginFormValues {
  username: string;
  password: string;
}

export type LoginFormResult =
  { success: true; input: LoginInput } | { success: false; message: string };

// The schema in `shared` owns the rules; this only turns its failure into one message for the form.
export function parseLoginForm(values: LoginFormValues): LoginFormResult {
  const parsed = LoginInputSchema.safeParse(values);
  if (parsed.success) {
    return { success: true, input: parsed.data };
  }

  const usernameIssue = parsed.error.issues.find((issue) => issue.path[0] === 'username');
  if (usernameIssue) {
    const message =
      usernameIssue.code === 'too_big'
        ? `Username must be ${String(USERNAME_MAX_LENGTH)} characters or fewer`
        : 'Enter your username';
    return { success: false, message };
  }

  const tooLong = parsed.error.issues.some((issue) => issue.code === 'too_big');
  const message = tooLong
    ? `Password must be ${String(PASSWORD_MAX_LENGTH)} characters or fewer`
    : 'Enter your password';
  return { success: false, message };
}
