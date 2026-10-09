import { z } from 'zod';

export const CATEGORY_NAME_MAX_LENGTH = 100;

export const categoryNameSchema = z
    .string()
    .trim()
    .min(1)
    .max(CATEGORY_NAME_MAX_LENGTH);

/** One node of the category tree; the client builds the tree from parentId. */
export const categorySchema = z.object({
    id: z.uuid(),
    /** Null for a top-level category. */
    parentId: z.uuid().nullable(),
    name: categoryNameSchema,
    /** How many e-books have exactly this category, not counting sub-categories. */
    ebookCount: z.int().nonnegative(),
});

export type Category = z.infer<typeof categorySchema>;
