import type { AuthService } from '@personalkanban/core';
import {
  PASSWORD_MAX_LENGTH,
  USERNAME_MAX_LENGTH,
  UserIdSchema,
  type SetPasswordInput,
} from '@personalkanban/shared';
import { describe, expect, it, vi } from 'vitest';
import type { Prompter } from '../src/prompter';
import { runSetPassword } from '../src/set-password-command';

const PASSWORD = 'a long test password';

/** Answers the questions from a list, in order, and notes each question and whether it was hidden. */
function makeFakePrompter(answers: (string | undefined)[]) {
  const asked: { question: string; hidden: boolean }[] = [];
  const answer = (hidden: boolean) => (question: string) => {
    asked.push({ question, hidden });
    return Promise.resolve(answers[asked.length - 1]);
  };
  const prompter: Prompter = {
    ask: answer(false),
    askHidden: answer(true),
    close: () => undefined,
  };
  return { prompter, asked };
}

function makeFakeAuth() {
  const setPassword = vi.fn<AuthService['setPassword']>((input: SetPasswordInput) =>
    Promise.resolve({ id: UserIdSchema.parse('user-1'), username: input.username }),
  );
  return { setPassword };
}

describe('runSetPassword', () => {
  it('sets the account and says what it did', async () => {
    const { prompter } = makeFakePrompter(['  Ada ', PASSWORD, PASSWORD]);
    const auth = makeFakeAuth();

    const result = await runSetPassword(prompter, auth);

    expect(result).toEqual({
      ok: true,
      message: 'The account is now "ada". Every session has been signed out.',
    });
    expect(auth.setPassword).toHaveBeenCalledExactlyOnceWith({
      username: 'ada',
      password: PASSWORD,
    });
  });

  it('hides both passwords, but not the username', async () => {
    const { prompter, asked } = makeFakePrompter(['ada', PASSWORD, PASSWORD]);

    await runSetPassword(prompter, makeFakeAuth());

    expect(asked).toEqual([
      { question: 'Username: ', hidden: false },
      { question: 'New password (12 characters or more): ', hidden: true },
      { question: 'The same password again: ', hidden: true },
    ]);
  });

  // failure cases

  const usernameRule = 'The username must be 1 to 50 characters. Nothing was changed.';
  const passwordRule = 'The password must be 12 to 128 characters. Nothing was changed.';
  const longName = 'a'.repeat(USERNAME_MAX_LENGTH + 1);
  const longPassword = 'a'.repeat(PASSWORD_MAX_LENGTH + 1);

  it.each([
    [
      'the passwords differ',
      ['ada', PASSWORD, `${PASSWORD}!`],
      'The two passwords differ. Nothing was changed.',
    ],
    ['the password is too short', ['ada', 'too short', 'too short'], passwordRule],
    ['the password is too long', ['ada', longPassword, longPassword], passwordRule],
    ['the username is empty', ['  ', PASSWORD, PASSWORD], usernameRule],
    ['the username is too long', [longName, PASSWORD, PASSWORD], usernameRule],
  ])('changes nothing when %s', async (_name, answers, message) => {
    const { prompter } = makeFakePrompter(answers);
    const auth = makeFakeAuth();

    const result = await runSetPassword(prompter, auth);

    expect(result).toEqual({ ok: false, message });
    expect(auth.setPassword).not.toHaveBeenCalled();
  });

  it.each([
    ['the username', [undefined], 1],
    ['the password', ['ada', undefined], 2],
    ['the repeat', ['ada', PASSWORD, undefined], 3],
  ])('stops at once when cancelled at %s', async (_name, answers, questions) => {
    const { prompter, asked } = makeFakePrompter(answers);
    const auth = makeFakeAuth();

    const result = await runSetPassword(prompter, auth);

    expect(result).toEqual({ ok: false, message: 'Cancelled. Nothing was changed.' });
    expect(asked).toHaveLength(questions);
    expect(auth.setPassword).not.toHaveBeenCalled();
  });
});
