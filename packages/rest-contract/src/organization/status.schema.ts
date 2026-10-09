import { z } from 'zod';

export const STATUS_NAME_MAX_LENGTH = 50;

/** How an e-book without a status shows; no status may take this name. */
export const NO_STATUS_LABEL = '-';

export const statusNameSchema = z
    .string()
    .trim()
    .min(1)
    .max(STATUS_NAME_MAX_LENGTH)
    .refine((name) => name !== NO_STATUS_LABEL, {
        message: `"${NO_STATUS_LABEL}" stands for no status`,
    });

export const statusSchema = z.object({
    id: z.uuid(),
    name: statusNameSchema,
    /** How many of the user's e-books have this status. */
    ebookCount: z.int().nonnegative(),
});

export type Status = z.infer<typeof statusSchema>;
