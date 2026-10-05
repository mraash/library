import { z } from 'zod';

import { opaqueTokenSchema } from './field.schema.js';
import { userSchema } from './user.schema.js';

/**
 * What a client holds after it authenticates. The access token is a JWT the
 * client sends as a bearer token; the refresh token is opaque and is exchanged
 * for a new session once the access token expires.
 */
export const sessionSchema = z.object({
    user: userSchema,
    accessToken: opaqueTokenSchema,
    accessTokenExpiresInSeconds: z.int().positive(),
    refreshToken: opaqueTokenSchema,
});

export type Session = z.infer<typeof sessionSchema>;
