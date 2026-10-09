import { z } from 'zod';

import { statusNameSchema } from './status.schema.js';

export const createStatusRequestSchema = z.object({
    name: statusNameSchema,
});

export type CreateStatusRequest = z.infer<typeof createStatusRequestSchema>;

export const updateStatusRequestSchema = z.object({
    name: statusNameSchema,
});

export type UpdateStatusRequest = z.infer<typeof updateStatusRequestSchema>;

/** The status a new e-book gets; null gives new e-books no status. */
export const setDefaultStatusRequestSchema = z.object({
    statusId: z.uuid().nullable(),
});

export type SetDefaultStatusRequest = z.infer<
    typeof setDefaultStatusRequestSchema
>;
