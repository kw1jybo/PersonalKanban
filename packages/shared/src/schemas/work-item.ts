import { z } from 'zod';
import { CategoryIdSchema } from './category';

export const TITLE_MAX_LENGTH = 120;
export const NOTES_MAX_LENGTH = 5000;

export const WorkItemStateSchema = z.enum(['backlog', 'todo', 'in_progress', 'blocked', 'done']);
export type WorkItemState = z.infer<typeof WorkItemStateSchema>;

export const WorkItemIdSchema = z.string().min(1).brand<'WorkItemId'>();
export type WorkItemId = z.infer<typeof WorkItemIdSchema>;

export const WorkItemTitleSchema = z.string().trim().min(1).max(TITLE_MAX_LENGTH);
export type WorkItemTitle = z.infer<typeof WorkItemTitleSchema>;

export const WorkItemNotesSchema = z.string().max(NOTES_MAX_LENGTH);
export type WorkItemNotes = z.infer<typeof WorkItemNotesSchema>;

export const WorkItemIdInputSchema = z.object({ id: WorkItemIdSchema });
export type WorkItemIdInput = z.infer<typeof WorkItemIdInputSchema>;

export const WorkItemNumberSchema = z.int().min(1).brand<'WorkItemNumber'>();
export type WorkItemNumber = z.infer<typeof WorkItemNumberSchema>;

export const ASSIGNED_TO_MAX_LENGTH = 50;

/** Who an item is for: a name, as typed. There is one account, so there is no list of people to pick from. */
export const AssignedToSchema = z.string().trim().min(1).max(ASSIGNED_TO_MAX_LENGTH);
export type AssignedTo = z.infer<typeof AssignedToSchema>;

export const WorkItemSizeSchema = z.enum(['x-small', 'small', 'medium', 'large', 'x-large']);
export type WorkItemSize = z.infer<typeof WorkItemSizeSchema>;

const ITEM_PREFIX = 'PK';

/** How an item is named, such as `PK-12`. */
export function formatItemNumber(boardNumber: WorkItemNumber): string {
  return `${ITEM_PREFIX}-${String(boardNumber)}`;
}

const ITEM_NAME = new RegExp(`^${ITEM_PREFIX}-\\d+$`, 'i');

/**
 * How a script or a person points at one item: by its name, `PK-12` in either case, or by its id. Anything
 * that is not a possible name, `PK-0` included, is taken for an id.
 */
export const WorkItemReferenceSchema = z.union([
  z
    .string()
    .regex(ITEM_NAME)
    .transform((name) => Number(name.slice(ITEM_PREFIX.length + 1)))
    .pipe(WorkItemNumberSchema)
    .transform((boardNumber) => ({ boardNumber })),
  WorkItemIdSchema.transform((id) => ({ id })),
]);
export type WorkItemReference = z.infer<typeof WorkItemReferenceSchema>;

export const WorkItemSchema = z.object({
  id: WorkItemIdSchema,
  boardNumber: WorkItemNumberSchema,
  title: WorkItemTitleSchema,
  notes: WorkItemNotesSchema,
  state: WorkItemStateSchema,
  categoryId: CategoryIdSchema.nullable(),
  size: WorkItemSizeSchema.nullable(),
  assignedTo: AssignedToSchema.nullable(),
  position: z.int().min(0),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
  archivedAt: z.iso.datetime().nullable(),
});
export type WorkItem = z.infer<typeof WorkItemSchema>;

export const CreateWorkItemInputSchema = z.object({
  title: WorkItemTitleSchema,
  notes: WorkItemNotesSchema.default(''),
  state: WorkItemStateSchema.default('backlog'),
  categoryId: CategoryIdSchema.nullable().default(null),
  size: WorkItemSizeSchema.nullable().default(null),
  assignedTo: AssignedToSchema.nullable().default(null),
});
export type CreateWorkItemInput = z.infer<typeof CreateWorkItemInputSchema>;

export const UpdateWorkItemInputSchema = z.object({
  id: WorkItemIdSchema,
  title: WorkItemTitleSchema.optional(),
  notes: WorkItemNotesSchema.optional(),
  /** Left out, the category stays as it is. `null` takes it away. */
  categoryId: CategoryIdSchema.nullable().optional(),
  /** Left out, the size stays as it is. `null` takes it away. */
  size: WorkItemSizeSchema.nullable().optional(),
  /** Left out, who it is for stays as it is. `null` takes it away. */
  assignedTo: AssignedToSchema.nullable().optional(),
});
export type UpdateWorkItemInput = z.infer<typeof UpdateWorkItemInputSchema>;

export const MoveWorkItemInputSchema = z.object({
  id: WorkItemIdSchema,
  state: WorkItemStateSchema,
  position: z.int().min(0),
});
export type MoveWorkItemInput = z.infer<typeof MoveWorkItemInputSchema>;

export const SEARCH_TEXT_MAX_LENGTH = 200;

/** Which items to look for. With nothing set, every item on the board matches. */
export const WorkItemSearchSchema = z.object({
  /** Looked for in titles and notes, ignoring case. An item name, such as `PK-12`, finds that item too. */
  text: z.string().max(SEARCH_TEXT_MAX_LENGTH).default(''),
  categoryId: CategoryIdSchema.optional(),
  includeArchived: z.boolean().default(false),
});
export type WorkItemSearch = z.infer<typeof WorkItemSearchSchema>;

export const BoardSchema = z.record(WorkItemStateSchema, z.array(WorkItemSchema));
export type Board = z.infer<typeof BoardSchema>;
