import { z } from 'zod';

/**
 * Temporary contract used to verify the full stack: database, API and client.
 * Remove it together with the HelloMessage model once the skeleton is proven.
 */
export const helloMessageSchema = z.object({
    id: z.uuid(),
    text: z.string().min(1),
});

export type HelloMessage = z.infer<typeof helloMessageSchema>;
