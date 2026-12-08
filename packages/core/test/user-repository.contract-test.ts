import { PasswordHashSchema, UserIdSchema, type User } from '@personalkanban/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { UserRepository } from '../src/user-repository';

function makeUser(): User {
  return {
    id: UserIdSchema.parse('user-1'),
    username: 'ada',
    passwordHash: PasswordHashSchema.parse('a-hash'),
  };
}

/** A fresh, empty repository for one test, and how to clean up after it. */
export interface UserRepositoryUnderTest {
  repository: UserRepository;
  dispose?: () => Promise<void>;
}

export function describeUserRepository(
  name: string,
  makeRepository: () => Promise<UserRepositoryUnderTest>,
): void {
  describe(name, () => {
    let repository: UserRepository;
    let dispose: (() => Promise<void>) | undefined;

    beforeEach(async () => {
      const made = await makeRepository();
      repository = made.repository;
      dispose = made.dispose;
    });

    afterEach(async () => {
      await dispose?.();
    });

    it('has no user to begin with', async () => {
      expect(await repository.get()).toBeUndefined();
    });

    it('returns the saved user', async () => {
      await repository.save(makeUser());

      expect(await repository.get()).toStrictEqual(makeUser());
    });

    it.each([
      ['the same id', {}],
      ['another id', { id: UserIdSchema.parse('user-2') }],
    ])('replaces the one account when saving %s', async (_name, change) => {
      await repository.save(makeUser());
      const replacement = { ...makeUser(), username: 'grace', ...change };

      await repository.save(replacement);

      expect(await repository.get()).toStrictEqual(replacement);
    });

    it('is not changed by changing what was saved or returned', async () => {
      const saved = makeUser();
      await repository.save(saved);
      saved.username = 'changed after saving';
      const returned = await repository.get();
      if (returned !== undefined) {
        returned.username = 'changed after reading';
      }

      expect(await repository.get()).toStrictEqual(makeUser());
    });
  });
}
