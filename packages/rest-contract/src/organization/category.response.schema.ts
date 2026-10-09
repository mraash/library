import { z } from 'zod';

import { categorySchema } from './category.schema.js';

/** Every category of the user, siblings in name order. */
export const categoryListResponseSchema = z.object({
    items: z.array(categorySchema),
});

export type CategoryListResponse = z.infer<typeof categoryListResponseSchema>;
