import { TokenHashSchema, UserIdSchema, type Session } from '@personalkanban/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { SessionRepository } from '../src/session-repository';

const FIRST = TokenHashSchema.parse('hash-1');
const SECOND = TokenHashSchema.parse('hash-2');

function makeSession(tokenHash = FIRST): Session {
  return {
    tokenHash,
    userId: UserIdSchema.parse('user-1'),
    expiresAt: '2026-02-01T03:04:05.000Z',
  };
}

/** A fresh, empty repository for one test, and how to clean up after it. */
export interface SessionRepositoryUnderTest {
  repository: SessionRepository;
  dispose?: () => Promise<void>;
}

export function describeSessionRepository(
  name: string,
  makeRepository: () => Promise<SessionRepositoryUnderTest>,
): void {
  describe(name, () => {
    let repository: SessionRepository;
    let dispose: (() => Promise<void>) | undefined;

    beforeEach(async () => {
      const made = await makeRepository();
      repository = made.repository;
      dispose = made.dispose;
    });

    afterEach(async () => {
      await dispose?.();
    });

    async function getBoth(): Promise<(Session | undefined)[]> {
      return [await repository.get(FIRST), await repository.get(SECOND)];
    }

    it('returns undefined for an unknown hash', async () => {
      expect(await repository.get(FIRST)).toBeUndefined();
    });

    it('keeps each saved session under its own hash', async () => {
      await repository.save(makeSession(FIRST));
      await repository.save(makeSession(SECOND));

      expect(await getBoth()).toStrictEqual([makeSession(FIRST), makeSession(SECOND)]);
    });

    it('replaces a session saved again under the same hash', async () => {
      await repository.save(makeSession());
      const later = { ...makeSession(), expiresAt: '2026-03-01T00:00:00.000Z' };

      await repository.save(later);

      expect(await repository.get(FIRST)).toStrictEqual(later);
    });

    it('deletes only the session asked for', async () => {
      await repository.save(makeSession(FIRST));
      await repository.save(makeSession(SECOND));

      await repository.delete(FIRST);

      expect(await getBoth()).toStrictEqual([undefined, makeSession(SECOND)]);
    });

    it('does nothing when deleting an unknown hash', async () => {
      await repository.save(makeSession(FIRST));

      await repository.delete(SECOND);

      expect(await repository.get(FIRST)).toStrictEqual(makeSession(FIRST));
    });

    it('deletes every session at once', async () => {
      await repository.save(makeSession(FIRST));
      await repository.save(makeSession(SECOND));

      await repository.deleteAll();

      expect(await getBoth()).toStrictEqual([undefined, undefined]);
    });

    it('is not changed by changing what was saved or returned', async () => {
      const saved = makeSession();
      await repository.save(saved);
      saved.expiresAt = 'changed after saving';
      const returned = await repository.get(FIRST);
      if (returned !== undefined) {
        returned.expiresAt = 'changed after reading';
      }

      expect(await repository.get(FIRST)).toStrictEqual(makeSession());
    });
  });
}
