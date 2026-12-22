import { greet } from '@personalkanban/core';
import { GreetInputSchema, GreetOutputSchema } from '@personalkanban/shared';
import { authRouter } from './auth-router';
import { billRouter } from './bill-router';
import { categoryRouter } from './category-router';
import { publicProcedure, router } from './trpc';
import { workItemRouter } from './work-item-router';

export const appRouter = router({
  auth: authRouter,
  workItem: workItemRouter,
  category: categoryRouter,
  bill: billRouter,
  hello: router({
    greet: publicProcedure
      .input(GreetInputSchema)
      .output(GreetOutputSchema)
      .query(({ ctx, input }) => greet(ctx.user?.id, input)),
  }),
});

export type AppRouter = typeof appRouter;
