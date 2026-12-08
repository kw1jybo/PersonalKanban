import { randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from 'node:crypto';
import type { PasswordHasher } from '@personalkanban/core';
import { PasswordHashSchema, type PasswordHash } from '@personalkanban/shared';
import { z } from 'zod';

// OWASP's minimum for scrypt: 128 MiB of memory and a noticeable fraction of a second per password. Slow on
// purpose, so that guessing from a stolen database is slow too.
const COST = { N: 2 ** 17, r: 8, p: 1 };
const SALT_BYTES = 16;
const KEY_BYTES = 32;
// Node refuses to use more than 32 MiB unless told otherwise.
const MAX_MEMORY = 256 * 1024 * 1024;

const count = z.coerce.number().int().positive();

/** `scrypt$N$r$p$salt$key`. The cost is stored, so raising it later does not break an existing password. */
const StoredHashSchema = z.tuple([
  z.literal('scrypt'),
  count,
  count,
  count,
  z.string().min(1),
  z.string().min(1),
]);

function deriveKey(password: string, salt: Buffer, options: ScryptOptions): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    // One accented letter can be typed as one character or two. Normalizing makes them the same password.
    const normalized = password.normalize('NFC');
    scrypt(normalized, salt, KEY_BYTES, { ...options, maxmem: MAX_MEMORY }, (error, key) => {
      if (error === null) {
        resolve(key);
      } else {
        reject(error);
      }
    });
  });
}

export function createScryptPasswordHasher(): PasswordHasher {
  return {
    async hash(password: string): Promise<PasswordHash> {
      const salt = randomBytes(SALT_BYTES);
      const key = await deriveKey(password, salt, COST);
      const parts = [
        'scrypt',
        COST.N,
        COST.r,
        COST.p,
        salt.toString('base64url'),
        key.toString('base64url'),
      ];
      return PasswordHashSchema.parse(parts.join('$'));
    },

    /** Throws for a hash it cannot read: that is damaged data, not a wrong password. */
    async verify(password: string, hash: PasswordHash): Promise<boolean> {
      const [, N, r, p, salt, key] = StoredHashSchema.parse(hash.split('$'));
      const expected = Buffer.from(key, 'base64url');
      const actual = await deriveKey(password, Buffer.from(salt, 'base64url'), { N, r, p });
      // The length check matters: `timingSafeEqual` throws on a mismatch.
      return expected.length === actual.length && timingSafeEqual(expected, actual);
    },
  };
}
