import { greet } from '@personalkanban/core';
import { GreetInputSchema, GreetOutputSchema } from '@personalkanban/shared';
import { publicProcedure, router } from './trpc';
import { workItemRouter } from './work-item-router';

export const appRouter = router({
  workItem: workItemRouter,
  hello: router({
    greet: publicProcedure
      .input(GreetInputSchema)
      .output(GreetOutputSchema)
      .query(({ ctx, input }) => greet(ctx.userId, input)),
  }),
});

export type AppRouter = typeof appRouter;
