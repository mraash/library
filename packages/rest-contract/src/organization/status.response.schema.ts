import { z } from 'zod';

import { statusSchema } from './status.schema.js';

/** The user's statuses in display order, and which one new e-books get. */
export const statusListResponseSchema = z.object({
    items: z.array(statusSchema),
    /** Null when new e-books get no status. */
    defaultStatusId: z.uuid().nullable(),
    /** How many of the user's e-books have no status. */
    noStatusEbookCount: z.int().nonnegative(),
});

export type StatusListResponse = z.infer<typeof statusListResponseSchema>;
