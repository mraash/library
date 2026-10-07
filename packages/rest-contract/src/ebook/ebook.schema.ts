import { z } from 'zod';

import { ebookFormatSchema, ebookTitleSchema } from './field.schema.js';

export const ebookSchema = z.object({
    id: z.uuid(),
    title: ebookTitleSchema,
    /** Null until a file is attached (reserved for a future empty e-book). */
    format: ebookFormatSchema.nullable(),
    originalFilename: z.string().nullable(),
    fileSizeBytes: z.int().nonnegative().nullable(),
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
});

export type Ebook = z.infer<typeof ebookSchema>;
