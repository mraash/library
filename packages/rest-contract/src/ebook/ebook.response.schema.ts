import { z } from 'zod';

import {
    authorsSchema,
    descriptionSchema,
    ebookTitleSchema,
    isbnSchema,
    languageSchema,
    publisherSchema,
    seriesNumberSchema,
    seriesSchema,
    tagsSchema,
    yearSchema,
} from '../metadata/field.schema.js';
import { ebookSchema } from './ebook.schema.js';
import { ebookFormatSchema } from './field.schema.js';

export const ebookListResponseSchema = z.object({
    items: z.array(ebookSchema),
    total: z.int().nonnegative(),
    page: z.int().positive(),
    pageSize: z.int().positive(),
});

export type EbookListResponse = z.infer<typeof ebookListResponseSchema>;

export const bulkEditResponseSchema = z.object({
    updatedCount: z.int().nonnegative(),
});

export type BulkEditResponse = z.infer<typeof bulkEditResponseSchema>;

/** A named field of the file, as text, by the name the file gives it. */
export const fileCustomFieldSchema = z.object({
    name: z.string().min(1),
    value: z.string(),
});

export type FileCustomField = z.infer<typeof fileCustomFieldSchema>;

/**
 * What a file holds, read before it is attached to an empty e-book, so the
 * user can choose between its metadata and the saved metadata.
 */
export const fileMetadataPreviewSchema = z.object({
    format: ebookFormatSchema,

    title: ebookTitleSchema.nullable(),
    authors: authorsSchema,
    language: languageSchema.nullable(),
    publisher: publisherSchema.nullable(),
    year: yearSchema.nullable(),
    isbn: isbnSchema.nullable(),
    series: seriesSchema.nullable(),
    seriesNumber: seriesNumberSchema.nullable(),
    description: descriptionSchema.nullable(),
    tags: tagsSchema,
    /** Only the fields the file has a value in. */
    customFields: z.array(fileCustomFieldSchema),

    /** The file's cover image as a data URL; null when it has none. */
    cover: z.string().nullable(),
});

export type FileMetadataPreview = z.infer<typeof fileMetadataPreviewSchema>;
