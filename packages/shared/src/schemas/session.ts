import { z } from 'zod';
import { UserIdSchema } from './user';

/** The secret the browser holds. Whoever has it is signed in, so it is never stored. */
export const SessionTokenSchema = z.string().min(1).brand<'SessionToken'>();
export type SessionToken = z.infer<typeof SessionTokenSchema>;

/** What is stored in its place. A different brand, so the token itself cannot be saved by mistake. */
export const TokenHashSchema = z.string().min(1).brand<'TokenHash'>();
export type TokenHash = z.infer<typeof TokenHashSchema>;

export const SessionSchema = z.object({
  tokenHash: TokenHashSchema,
  userId: UserIdSchema,
  expiresAt: z.iso.datetime(),
});
export type Session = z.infer<typeof SessionSchema>;
