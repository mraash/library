import { z } from 'zod';

import {
    ebookFormatSchema,
    ebookSortFieldSchema,
    ebookTitleSchema,
    sortDirectionSchema,
} from './field.schema.js';

const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 100;
const MAX_DOWNLOAD_MANY_IDS = 50;

/** The file itself travels as multipart; this only covers the title override. */
export const createEbookRequestSchema = z.object({
    title: ebookTitleSchema.optional(),
});

export type CreateEbookRequest = z.infer<typeof createEbookRequestSchema>;

export const updateEbookRequestSchema = z.object({
    title: ebookTitleSchema,
});

export type UpdateEbookRequest = z.infer<typeof updateEbookRequestSchema>;

export type UpdateEbookInput = z.input<typeof updateEbookRequestSchema>;

export const ebookListQuerySchema = z.object({
    page: z.coerce.number().int().positive().default(1),
    pageSize: z.coerce
        .number()
        .int()
        .positive()
        .max(MAX_PAGE_SIZE)
        .default(DEFAULT_PAGE_SIZE),
    search: z.string().trim().optional(),
    format: ebookFormatSchema.optional(),
    sortBy: ebookSortFieldSchema.default('createdAt'),
    sortDir: sortDirectionSchema.default('desc'),
});

export type EbookListQuery = z.infer<typeof ebookListQuerySchema>;

export const downloadManyRequestSchema = z.object({
    ids: z.array(z.uuid()).min(1).max(MAX_DOWNLOAD_MANY_IDS),
});

export type DownloadManyRequest = z.infer<typeof downloadManyRequestSchema>;
