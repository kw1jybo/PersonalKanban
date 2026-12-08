import {
  BoardSchema,
  CreateWorkItemInputSchema,
  MoveWorkItemInputSchema,
  UpdateWorkItemInputSchema,
  WorkItemIdInputSchema,
  WorkItemSchema,
} from '@personalkanban/shared';
import { z } from 'zod';
import { protectedProcedure, router } from './trpc';

export const workItemRouter = router({
  board: protectedProcedure.output(BoardSchema).query(({ ctx }) => ctx.workItems.getBoard()),
  archived: protectedProcedure
    .output(z.array(WorkItemSchema))
    .query(({ ctx }) => ctx.workItems.listArchived()),
  create: protectedProcedure
    .input(CreateWorkItemInputSchema)
    .output(WorkItemSchema)
    .mutation(({ ctx, input }) => ctx.workItems.createWorkItem(input)),
  update: protectedProcedure
    .input(UpdateWorkItemInputSchema)
    .output(WorkItemSchema)
    .mutation(({ ctx, input }) => ctx.workItems.updateWorkItem(input)),
  move: protectedProcedure
    .input(MoveWorkItemInputSchema)
    .output(WorkItemSchema)
    .mutation(({ ctx, input }) => ctx.workItems.moveWorkItem(input)),
  archive: protectedProcedure
    .input(WorkItemIdInputSchema)
    .output(WorkItemSchema)
    .mutation(({ ctx, input }) => ctx.workItems.archiveWorkItem(input)),
  restore: protectedProcedure
    .input(WorkItemIdInputSchema)
    .output(WorkItemSchema)
    .mutation(({ ctx, input }) => ctx.workItems.restoreWorkItem(input)),
  delete: protectedProcedure
    .input(WorkItemIdInputSchema)
    .output(WorkItemSchema)
    .mutation(({ ctx, input }) => ctx.workItems.deleteWorkItem(input)),
});
