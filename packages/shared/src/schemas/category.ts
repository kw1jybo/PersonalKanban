import { z } from 'zod';

export const CATEGORY_NAME_MAX_LENGTH = 30;

export const CategoryIdSchema = z.string().min(1).brand<'CategoryId'>();
export type CategoryId = z.infer<typeof CategoryIdSchema>;

export const CategoryNameSchema = z.string().trim().min(1).max(CATEGORY_NAME_MAX_LENGTH);
export type CategoryName = z.infer<typeof CategoryNameSchema>;

/**
 * A fixed set, so that text on every colour stays readable. These are only names: the screen decides what
 * each one looks like.
 */
export const CategoryColourSchema = z.enum([
  'red',
  'orange',
  'yellow',
  'green',
  'blue',
  'purple',
  'pink',
  'grey',
]);
export type CategoryColour = z.infer<typeof CategoryColourSchema>;

export const CategorySchema = z.object({
  id: CategoryIdSchema,
  name: CategoryNameSchema,
  colour: CategoryColourSchema,
});
export type Category = z.infer<typeof CategorySchema>;

export const CreateCategoryInputSchema = CategorySchema.omit({ id: true });
export type CreateCategoryInput = z.infer<typeof CreateCategoryInputSchema>;

export const UpdateCategoryInputSchema = z.object({
  id: CategoryIdSchema,
  name: CategoryNameSchema.optional(),
  colour: CategoryColourSchema.optional(),
});
export type UpdateCategoryInput = z.infer<typeof UpdateCategoryInputSchema>;

export const CategoryIdInputSchema = z.object({ id: CategoryIdSchema });
export type CategoryIdInput = z.infer<typeof CategoryIdInputSchema>;
