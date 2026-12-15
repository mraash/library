import { z } from 'zod';

import { emailSchema } from './field.schema.js';

export const userSchema = z.object({
    id: z.uuid(),
    email: emailSchema,
});

export type User = z.infer<typeof userSchema>;

/**
 * The signed-in user as the account page shows it: what a session carries,
 * plus how the account can sign in.
 */
export const accountSchema = userSchema.extend({
    emailConfirmed: z.boolean(),
    /** False while the account only signs in through Google. */
    hasPassword: z.boolean(),
    googleLinked: z.boolean(),
});

export type Account = z.infer<typeof accountSchema>;
