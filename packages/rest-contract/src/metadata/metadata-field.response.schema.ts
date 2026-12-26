import { z } from 'zod';

import { valueAliasesSchema } from './field.schema.js';
import { metadataFieldSchema } from './metadata-field.schema.js';

/** Every field the user's e-books can have: the default ones, then custom. */
export const metadataFieldListResponseSchema = z.object({
    items: z.array(metadataFieldSchema),
});

export type MetadataFieldListResponse = z.infer<
    typeof metadataFieldListResponseSchema
>;

/**
 * A distinct value of a field. A list field counts each item separately;
 * a date is YYYY-MM-DD. A long text is given by its start, one character longer
 * than LONG_TEXT_START_LENGTH when the text goes on beyond that length.
 *
 * An alias is no value of its own: the e-books that hold it count with the
 * value it is an alias of. A value with aliases, and an option of a custom
 * select field, is listed even when no e-book holds it.
 */
export const metadataFieldValueSchema = z.object({
    value: z.union([z.string(), z.number(), z.boolean()]),
    aliases: valueAliasesSchema,
    ebookCount: z.int().nonnegative(),
});

export type MetadataFieldValue = z.infer<typeof metadataFieldValueSchema>;

export const metadataFieldValueListResponseSchema = z.object({
    items: z.array(metadataFieldValueSchema),
});

export type MetadataFieldValueListResponse = z.infer<
    typeof metadataFieldValueListResponseSchema
>;
