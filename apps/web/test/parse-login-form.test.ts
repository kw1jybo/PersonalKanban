import { PASSWORD_MAX_LENGTH, USERNAME_MAX_LENGTH } from '@personalkanban/shared';
import { describe, expect, it } from 'vitest';
import { parseLoginForm } from '../src/parse-login-form';

const PASSWORD = 'correct horse battery';

describe('parseLoginForm', () => {
  it('tidies the username and leaves the password as typed', () => {
    const result = parseLoginForm({ username: '  Ada ', password: '  Spaced Out  ' });

    expect(result).toStrictEqual({
      success: true,
      input: { username: 'ada', password: '  Spaced Out  ' },
    });
  });

  // Signing in has no minimum length: that rule is for choosing a password.
  it('accepts a one-character password', () => {
    const result = parseLoginForm({ username: 'ada', password: 'x' });

    expect(result).toStrictEqual({ success: true, input: { username: 'ada', password: 'x' } });
  });

  it.each([
    { name: 'no username', username: '', password: PASSWORD, message: 'Enter your username' },
    {
      name: 'a blank username',
      username: '   ',
      password: PASSWORD,
      message: 'Enter your username',
    },
    { name: 'no password', username: 'ada', password: '', message: 'Enter your password' },
    { name: 'neither', username: '', password: '', message: 'Enter your username' },
    {
      name: 'a username that is too long',
      username: 'a'.repeat(USERNAME_MAX_LENGTH + 1),
      password: PASSWORD,
      message: `Username must be ${String(USERNAME_MAX_LENGTH)} characters or fewer`,
    },
    {
      name: 'a password that is too long',
      username: 'ada',
      password: 'a'.repeat(PASSWORD_MAX_LENGTH + 1),
      message: `Password must be ${String(PASSWORD_MAX_LENGTH)} characters or fewer`,
    },
  ])('explains $name', ({ username, password, message }) => {
    const result = parseLoginForm({ username, password });

    expect(result).toStrictEqual({ success: false, message });
  });
});
