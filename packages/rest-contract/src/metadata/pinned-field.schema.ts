import { z } from 'zod';

import { organizationFieldKeySchema } from '../organization/organization-field.schema.js';
import { metadataFieldKeySchema } from './field.schema.js';

/** A field that can be pinned: a metadata field, the category or the status. */
export const pinnedFieldKeySchema = z.union([
    organizationFieldKeySchema,
    metadataFieldKeySchema,
]);

export type PinnedFieldKey = z.infer<typeof pinnedFieldKeySchema>;

/**
 * The fields the user pinned, in the order they are shown. The API refuses a
 * long text field, which has no distinct values to browse.
 */
export const pinnedFieldsSchema = z.object({
    keys: z
        .array(pinnedFieldKeySchema)
        .refine((keys) => new Set(keys).size === keys.length, {
            message: 'A field can be pinned only once',
        }),
});

export type PinnedFields = z.infer<typeof pinnedFieldsSchema>;
