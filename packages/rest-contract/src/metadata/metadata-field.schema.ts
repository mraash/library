import { z } from 'zod';

import {
    metadataFieldKeySchema,
    metadataFieldNameSchema,
    metadataFieldTypeSchema,
    selectOptionsSchema,
} from './field.schema.js';

/**
 * An active field is in use. A disabled or blocked one holds no values, is
 * shown in the field list only, and takes no values from new files; a blocked
 * one also has its values deleted from those files. Only a default field can
 * be disabled, as a custom one is deleted instead. The title is always active.
 */
export const metadataFieldStateSchema = z.enum([
    'active',
    'disabled',
    'blocked',
]);

export type MetadataFieldState = z.infer<typeof metadataFieldStateSchema>;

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
     * with a value in it.
     */
    isGlobal: z.boolean(),
    state: metadataFieldStateSchema,
    /** How many of the user's e-books have a value in this field. */
    ebookCount: z.int().nonnegative(),
});

export type MetadataField = z.infer<typeof metadataFieldSchema>;
