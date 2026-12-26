import { z } from 'zod';

import { customFieldValueSchema } from '../metadata/custom-field-value.schema.js';
import {
    authorsSchema,
    descriptionSchema,
    ebookTitleSchema,
    isbnSchema,
    publisherSchema,
    seriesNumberSchema,
    seriesSchema,
    tagsSchema,
    yearSchema,
} from '../metadata/field.schema.js';
import { ebookFormatSchema, ebookSlugSchema } from './field.schema.js';

export const ebookSchema = z.object({
    id: z.uuid(),
    /** Unique among the user's e-books; changes with the title. */
    slug: ebookSlugSchema,

    title: ebookTitleSchema,
    authors: authorsSchema,
    /** A code; one saved earlier may be outside the languages to choose. */
    language: z.string().nullable(),
    publisher: publisherSchema,
    year: yearSchema.nullable(),
    isbn: isbnSchema.nullable(),
    series: seriesSchema.nullable(),
    seriesNumber: seriesNumberSchema.nullable(),
    description: descriptionSchema.nullable(),
    tags: tagsSchema,
    /** Only the custom fields this e-book has a value in. */
    customFields: z.array(customFieldValueSchema),

    /** Null when the e-book is in no category. */
    categoryId: z.uuid().nullable(),
    /** Null when the e-book has no status. */
    statusId: z.uuid().nullable(),

    /** Null for an empty e-book, until a file is attached. */
    format: ebookFormatSchema.nullable(),
    /** The name the file downloads under; null until a file is attached. */
    filename: z.string().nullable(),
    fileSizeBytes: z.int().nonnegative().nullable(),
    /**
     * Whether the e-book has a cover image, served at /ebooks/:id/cover: the
     * one its file holds, or for an empty e-book the one the user gave it.
     */
    hasCover: z.boolean(),
    /**
     * Whether a cover page was added before the PDF's first page; from then
     * on the cover can only be replaced.
     */
    coverPageAdded: z.boolean(),

    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
});

export type Ebook = z.infer<typeof ebookSchema>;
