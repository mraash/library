import { z } from 'zod';

import { emailSchema } from './field.schema.js';

export const userSchema = z.object({
    id: z.uuid(),
    email: emailSchema,
});

export type User = z.infer<typeof userSchema>;
