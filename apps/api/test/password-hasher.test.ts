import { scryptSync } from 'node:crypto';
import { PasswordHashSchema, type PasswordHash } from '@personalkanban/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import { createScryptPasswordHasher } from '../src/password-hasher';

// The same word with its accented letter as one character, and as an "e" followed by the accent.
const PASSWORD = 'café test words';
const SAME_PASSWORD_TYPED_ANOTHER_WAY = 'café test words';

describe('createScryptPasswordHasher', () => {
  const hasher = createScryptPasswordHasher();
  let hash: PasswordHash;

  // A real hash is slow on purpose, so the tests share one.
  beforeAll(async () => {
    hash = await hasher.hash(PASSWORD);
  });

  it('stores the cost and the salt with the key', () => {
    // scrypt, N = 2^17, r = 8, p = 1, a 16-byte salt and a 32-byte key.
    expect(hash).toMatch(/^scrypt\$131072\$8\$1\$[\w-]{22}\$[\w-]{43}$/);
  });

  it('gives a different hash each time for the same password', async () => {
    const another = await hasher.hash(PASSWORD);

    expect(another).not.toBe(hash);
  });

  it.each([
    ['the password', PASSWORD, true],
    ['its accented letter typed another way', SAME_PASSWORD_TYPED_ANOTHER_WAY, true],
    ['the letter without the accent', 'cafe test words', false],
    ['a different password', 'something else entirely', false],
  ])('checks %s', async (_name, password, expected) => {
    const matches = await hasher.verify(password, hash);

    expect(matches).toBe(expected);
  });

  it('still checks a hash made with a different cost', async () => {
    const salt = Buffer.from('a test salt');
    const key = scryptSync('old password', salt, 32, { N: 1024, r: 8, p: 1 });
    const older = PasswordHashSchema.parse(
      `scrypt$1024$8$1$${salt.toString('base64url')}$${key.toString('base64url')}`,
    );

    const matches = await hasher.verify('old password', older);

    expect(matches).toBe(true);
  });

  it('lets nothing in when the stored key decodes to nothing', async () => {
    const noKey = PasswordHashSchema.parse('scrypt$1024$8$1$c2FsdA$!');

    const matches = await hasher.verify('anything', noKey);

    expect(matches).toBe(false);
  });

  it.each([
    ['a plain password', 'correct horse battery'],
    ['another algorithm', 'bcrypt$1024$8$1$c2FsdA$a2V5'],
    ['a cost that is not a number', 'scrypt$lots$8$1$c2FsdA$a2V5'],
    ['a missing part', 'scrypt$1024$8$1$c2FsdA'],
  ])('throws for %s where a hash should be', async (_name, stored) => {
    const checking = hasher.verify('anything', PasswordHashSchema.parse(stored));

    await expect(checking).rejects.toThrow();
  });
});
