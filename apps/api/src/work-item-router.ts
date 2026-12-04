import {
  BoardSchema,
  CreateWorkItemInputSchema,
  MoveWorkItemInputSchema,
  UpdateWorkItemInputSchema,
  WorkItemSchema,
} from '@personalkanban/shared';
import { publicProcedure, router } from './trpc';

export const workItemRouter = router({
  board: publicProcedure.output(BoardSchema).query(({ ctx }) => ctx.workItems.getBoard()),
  create: publicProcedure
    .input(CreateWorkItemInputSchema)
    .output(WorkItemSchema)
    .mutation(({ ctx, input }) => ctx.workItems.createWorkItem(input)),
  update: publicProcedure
    .input(UpdateWorkItemInputSchema)
    .output(WorkItemSchema)
    .mutation(({ ctx, input }) => ctx.workItems.updateWorkItem(input)),
  move: publicProcedure
    .input(MoveWorkItemInputSchema)
    .output(WorkItemSchema)
    .mutation(({ ctx, input }) => ctx.workItems.moveWorkItem(input)),
});
