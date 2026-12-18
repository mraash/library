import { z } from 'zod';

/** What the API answers when a file does not fit in the user's storage. */
export const STORAGE_FULL_MESSAGE = 'Not enough storage space left';

/** How much the user's files take up, and how much they may. */
export const storageUsageResponseSchema = z.object({
    usedBytes: z.number().int().nonnegative(),
    limitBytes: z.number().int().positive(),
});

export type StorageUsageResponse = z.infer<typeof storageUsageResponseSchema>;
