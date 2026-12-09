import {
  CategoryIdInputSchema,
  CategorySchema,
  CreateCategoryInputSchema,
  UpdateCategoryInputSchema,
} from '@personalkanban/shared';
import { z } from 'zod';
import { protectedProcedure, router } from './trpc';

export const categoryRouter = router({
  list: protectedProcedure
    .output(z.array(CategorySchema))
    .query(({ ctx }) => ctx.categories.listCategories()),
  create: protectedProcedure
    .input(CreateCategoryInputSchema)
    .output(CategorySchema)
    .mutation(({ ctx, input }) => ctx.categories.createCategory(input)),
  update: protectedProcedure
    .input(UpdateCategoryInputSchema)
    .output(CategorySchema)
    .mutation(({ ctx, input }) => ctx.categories.updateCategory(input)),
  delete: protectedProcedure
    .input(CategoryIdInputSchema)
    .output(CategorySchema)
    .mutation(({ ctx, input }) => ctx.categories.deleteCategory(input)),
});
