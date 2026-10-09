import { z } from 'zod';

import { categoryNameSchema } from './category.schema.js';

export const createCategoryRequestSchema = z.object({
    name: categoryNameSchema,
    /** Null or absent for a top-level category. */
    parentId: z.uuid().nullable().default(null),
});

export type CreateCategoryRequest = z.infer<typeof createCategoryRequestSchema>;

export type CreateCategoryInput = z.input<typeof createCategoryRequestSchema>;

/**
 * Renames or moves a category. A null parent moves it to the top level; a
 * category cannot move under itself or one of its sub-categories.
 */
export const updateCategoryRequestSchema = z.object({
    name: categoryNameSchema.optional(),
    parentId: z.uuid().nullable().optional(),
});

export type UpdateCategoryRequest = z.infer<typeof updateCategoryRequestSchema>;
