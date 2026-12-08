import type { AuthService } from '@personalkanban/core';
import {
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  SetPasswordInputSchema,
  USERNAME_MAX_LENGTH,
} from '@personalkanban/shared';
import type { Prompter } from './prompter';

export interface CommandResult {
  ok: boolean;
  message: string;
}

/**
 * Asks for a username and a password (twice) and sets the account to them. The password is asked for rather
 * than taken from the command line, which the shell would keep in its history.
 */
export async function runSetPassword(
  prompter: Prompter,
  auth: Pick<AuthService, 'setPassword'>,
): Promise<CommandResult> {
  // Each check comes before the next question, so cancelling stops at once.
  const cancelled = { ok: false, message: 'Cancelled. Nothing was changed.' };
  const username = await prompter.ask('Username: ');
  if (username === undefined) {
    return cancelled;
  }
  const password = await prompter.askHidden(
    `New password (${String(PASSWORD_MIN_LENGTH)} characters or more): `,
  );
  if (password === undefined) {
    return cancelled;
  }
  const repeated = await prompter.askHidden('The same password again: ');
  if (repeated === undefined) {
    return cancelled;
  }
  if (password !== repeated) {
    return { ok: false, message: 'The two passwords differ. Nothing was changed.' };
  }

  const input = SetPasswordInputSchema.safeParse({ username, password });
  if (!input.success) {
    const rule =
      input.error.issues[0]?.path[0] === 'username'
        ? `The username must be 1 to ${String(USERNAME_MAX_LENGTH)} characters.`
        : `The password must be ${String(PASSWORD_MIN_LENGTH)} to ${String(PASSWORD_MAX_LENGTH)} characters.`;
    return { ok: false, message: `${rule} Nothing was changed.` };
  }

  const user = await auth.setPassword(input.data);
  return {
    ok: true,
    message: `The account is now "${user.username}". Every session has been signed out.`,
  };
}
