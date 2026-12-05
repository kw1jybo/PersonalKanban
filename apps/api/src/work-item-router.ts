import {
  BoardSchema,
  CreateWorkItemInputSchema,
  MoveWorkItemInputSchema,
  UpdateWorkItemInputSchema,
  WorkItemIdInputSchema,
  WorkItemSchema,
} from '@personalkanban/shared';
import { z } from 'zod';
import { publicProcedure, router } from './trpc';

export const workItemRouter = router({
  board: publicProcedure.output(BoardSchema).query(({ ctx }) => ctx.workItems.getBoard()),
  archived: publicProcedure
    .output(z.array(WorkItemSchema))
    .query(({ ctx }) => ctx.workItems.listArchived()),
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
  archive: publicProcedure
    .input(WorkItemIdInputSchema)
    .output(WorkItemSchema)
    .mutation(({ ctx, input }) => ctx.workItems.archiveWorkItem(input)),
  restore: publicProcedure
    .input(WorkItemIdInputSchema)
    .output(WorkItemSchema)
    .mutation(({ ctx, input }) => ctx.workItems.restoreWorkItem(input)),
  delete: publicProcedure
    .input(WorkItemIdInputSchema)
    .output(WorkItemSchema)
    .mutation(({ ctx, input }) => ctx.workItems.deleteWorkItem(input)),
});
