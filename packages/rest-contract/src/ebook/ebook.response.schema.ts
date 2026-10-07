import { z } from 'zod';

import { ebookSchema } from './ebook.schema.js';

export const ebookListResponseSchema = z.object({
    items: z.array(ebookSchema),
    total: z.int().nonnegative(),
    page: z.int().positive(),
    pageSize: z.int().positive(),
});

export type EbookListResponse = z.infer<typeof ebookListResponseSchema>;
