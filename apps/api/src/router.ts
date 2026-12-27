import { greet } from '@personalkanban/core';
import { GreetInputSchema, GreetOutputSchema } from '@personalkanban/shared';
import { categoryRouter } from './category-router';
import { authRouter, publicProcedure, router } from './trpc';
import { workItemRouter } from './work-item-router';

export const appRouter = router({
  auth: authRouter,
  workItem: workItemRouter,
  category: categoryRouter,
  hello: router({
    greet: publicProcedure
      .input(GreetInputSchema)
      .output(GreetOutputSchema)
      .query(({ ctx, input }) => greet(ctx.user?.id, input)),
  }),
});

export type AppRouter = typeof appRouter;
