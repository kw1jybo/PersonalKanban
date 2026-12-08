import { isDomainError } from '@personalkanban/core';
import type { FastifyError, FastifyReply, FastifyRequest } from 'fastify';
import { hasZodFastifySchemaValidationErrors } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { toHttpStatus } from './errors';

/** The body of every refused or failed REST request. `issues` is there when the input was invalid. */
export const ApiErrorSchema = z.object({
  message: z.string(),
  issues: z.array(z.object({ path: z.string(), message: z.string() })).optional(),
});
export type ApiError = z.infer<typeof ApiErrorSchema>;

/** Turns anything thrown while answering a REST request into a status and an `ApiError`. */
export function handleRestError(error: FastifyError, request: FastifyRequest, reply: FastifyReply) {
  if (isDomainError(error)) {
    return reply.status(toHttpStatus(error)).send({ message: error.message });
  }

  if (hasZodFastifySchemaValidationErrors(error)) {
    const issues = error.validation.map(({ instancePath, message }) => ({
      path: instancePath.slice(1).replaceAll('/', '.'),
      message: message ?? 'Invalid',
    }));
    return reply.status(400).send({ message: 'Invalid request', issues });
  }

  // Fastify's own refusals, such as a body that is not the JSON it claims to be.
  if (error.statusCode !== undefined && error.statusCode < 500) {
    return reply.status(error.statusCode).send({ message: error.message });
  }

  // Anything else is a bug here. The details go to the log, not to the caller.
  request.log.error({ err: error }, 'REST handler failed');
  return reply.status(500).send({ message: 'Something went wrong' });
}
