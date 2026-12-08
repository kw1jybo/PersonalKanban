import { LoginInputSchema, PublicUserSchema } from '@personalkanban/shared';
import { publicProcedure, router } from './trpc';

export const authRouter = router({
  /** Who is signed in. Signed out is an ordinary answer, `null`, not an error. */
  me: publicProcedure.output(PublicUserSchema.nullable()).query(({ ctx }) => ctx.user ?? null),

  login: publicProcedure
    .input(LoginInputSchema)
    .output(PublicUserSchema)
    .mutation(async ({ ctx, input }) => {
      const { token, expiresAt, user } = await ctx.auth.login(input);
      // The token goes only into the cookie, never into the reply, where page scripts could read it.
      ctx.sessionCookie.set(token, expiresAt);
      return user;
    }),

  logout: publicProcedure.mutation(async ({ ctx }) => {
    if (ctx.sessionCookie.token !== undefined) {
      await ctx.auth.logout(ctx.sessionCookie.token);
    }
    ctx.sessionCookie.clear();
  }),
});
