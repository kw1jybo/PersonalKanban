import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  TooManyAttemptsError,
  UnauthorizedError,
  ValidationError,
} from '@personalkanban/core';
import { TRPCError } from '@trpc/server';
import { describe, expect, it } from 'vitest';
import { toHttpStatus, toTRPCCode } from '../src/errors';
import { createCallerFactory, publicProcedure, router } from '../src/trpc';
import * as th from './test-fixtures';

describe('toTRPCCode', () => {
  it('maps every domain error to a tRPC code', () => {
    expect(toTRPCCode(new NotFoundError('Board', '1'))).toBe('NOT_FOUND');
    expect(toTRPCCode(new ForbiddenError())).toBe('FORBIDDEN');
    expect(toTRPCCode(new ValidationError('bad'))).toBe('BAD_REQUEST');
    expect(toTRPCCode(new ConflictError('clash'))).toBe('CONFLICT');
    expect(toTRPCCode(new UnauthorizedError('who?'))).toBe('UNAUTHORIZED');
    expect(toTRPCCode(new TooManyAttemptsError())).toBe('TOO_MANY_REQUESTS');
  });
});

describe('toHttpStatus', () => {
  it.each([
    { error: new NotFoundError('Board', '1'), status: 404 },
    { error: new ForbiddenError(), status: 403 },
    { error: new ValidationError('bad'), status: 400 },
    { error: new ConflictError('clash'), status: 409 },
    { error: new UnauthorizedError('who?'), status: 401 },
    { error: new TooManyAttemptsError(), status: 429 },
  ])('maps $error.code to $status', ({ error, status }) => {
    const result = toHttpStatus(error);

    expect(result).toBe(status);
  });
});

describe('domain error middleware', () => {
  const testRouter = router({
    missing: publicProcedure.query(() => {
      throw new NotFoundError('Board', '42');
    }),
    boom: publicProcedure.query(() => {
      throw new Error('unexpected');
    }),
  });
  const caller = createCallerFactory(testRouter)(th.makeContext());

  it('turns a DomainError into the matching TRPCError', async () => {
    const error = await caller.missing().catch((e: unknown) => e);
    expect(error).toBeInstanceOf(TRPCError);
    expect((error as TRPCError).code).toBe('NOT_FOUND');
    expect((error as TRPCError).message).toBe('Board 42 not found');
  });

  it('leaves unknown errors as internal server errors', async () => {
    const error = await caller.boom().catch((e: unknown) => e);
    expect((error as TRPCError).code).toBe('INTERNAL_SERVER_ERROR');
  });
});
