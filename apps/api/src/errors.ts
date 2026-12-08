import type { AnyDomainError } from '@personalkanban/core';
import { assertNever } from '@personalkanban/shared';
import type { TRPC_ERROR_CODE_KEY } from '@trpc/server';

/** The status a REST reply carries for a domain error. */
export function toHttpStatus(error: AnyDomainError): 400 | 401 | 403 | 404 | 409 | 429 {
  switch (error.code) {
    case 'NOT_FOUND':
      return 404;
    case 'FORBIDDEN':
      return 403;
    case 'VALIDATION':
      return 400;
    case 'CONFLICT':
      return 409;
    case 'UNAUTHORIZED':
      return 401;
    case 'TOO_MANY_ATTEMPTS':
      return 429;
    default:
      return assertNever(error);
  }
}

export function toTRPCCode(error: AnyDomainError): TRPC_ERROR_CODE_KEY {
  switch (error.code) {
    case 'NOT_FOUND':
      return 'NOT_FOUND';
    case 'FORBIDDEN':
      return 'FORBIDDEN';
    case 'VALIDATION':
      return 'BAD_REQUEST';
    case 'CONFLICT':
      return 'CONFLICT';
    case 'UNAUTHORIZED':
      return 'UNAUTHORIZED';
    case 'TOO_MANY_ATTEMPTS':
      return 'TOO_MANY_REQUESTS';
    default:
      return assertNever(error);
  }
}
