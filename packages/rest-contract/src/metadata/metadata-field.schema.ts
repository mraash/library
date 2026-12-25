import { z } from 'zod';

import {
    metadataFieldKeySchema,
    metadataFieldNameSchema,
    metadataFieldTypeSchema,
    selectOptionsSchema,
} from './field.schema.js';

/** A metadata field, default or custom, as the catalog browses it. */
export const metadataFieldSchema = z.object({
    key: metadataFieldKeySchema,
    name: metadataFieldNameSchema,
    type: metadataFieldTypeSchema,
    /** The allowed values of a select field; empty for every other type. */
    options: selectOptionsSchema,
    isCustom: z.boolean(),
    /**
     * A global field is shown on every e-book, a local one only on those
     * with a value in it. Default fields are always global.
     */
    isGlobal: z.boolean(),
    /** How many of the user's e-books have a value in this field. */
    ebookCount: z.int().nonnegative(),
});

export type MetadataField = z.infer<typeof metadataFieldSchema>;
