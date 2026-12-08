import { z } from 'zod';

export const USERNAME_MAX_LENGTH = 50;
export const PASSWORD_MIN_LENGTH = 12;
export const PASSWORD_MAX_LENGTH = 128;

export const UserIdSchema = z.string().min(1).brand<'UserId'>();
export type UserId = z.infer<typeof UserIdSchema>;

/** Trimmed and lowercased, so `Ada` and `ada ` name the same account. */
export const UsernameSchema = z.string().trim().toLowerCase().min(1).max(USERNAME_MAX_LENGTH);

/** What the password hasher produced. Branded, so a plain password cannot be stored by mistake. */
export const PasswordHashSchema = z.string().min(1).brand<'PasswordHash'>();
export type PasswordHash = z.infer<typeof PasswordHashSchema>;

/** The stored account. It holds the hash, so it never leaves the server. */
export const UserSchema = z.object({
  id: UserIdSchema,
  username: UsernameSchema,
  passwordHash: PasswordHashSchema,
});
export type User = z.infer<typeof UserSchema>;

/** The account as a client may see it. */
export const PublicUserSchema = UserSchema.omit({ passwordHash: true });
export type PublicUser = z.infer<typeof PublicUserSchema>;

/**
 * What signing in sends. No minimum length for the password: that rule is for choosing one, and changing it
 * later must not shut out an existing password. The maximum stops a huge input being hashed.
 */
export const LoginInputSchema = z.object({
  username: UsernameSchema,
  password: z.string().min(1).max(PASSWORD_MAX_LENGTH),
});
export type LoginInput = z.infer<typeof LoginInputSchema>;

/** A new username and password for the account. Spaces in a password are part of it, so it is not trimmed. */
export const SetPasswordInputSchema = z.object({
  username: UsernameSchema,
  password: z.string().min(PASSWORD_MIN_LENGTH).max(PASSWORD_MAX_LENGTH),
});
export type SetPasswordInput = z.infer<typeof SetPasswordInputSchema>;
