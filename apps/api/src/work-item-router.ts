import { BoardSchema, CreateWorkItemInputSchema, WorkItemSchema } from '@personalkanban/shared';
import { publicProcedure, router } from './trpc';

export const workItemRouter = router({
  board: publicProcedure.output(BoardSchema).query(({ ctx }) => ctx.workItems.getBoard()),
  create: publicProcedure
    .input(CreateWorkItemInputSchema)
    .output(WorkItemSchema)
    .mutation(({ ctx, input }) => ctx.workItems.createWorkItem(input)),
});
