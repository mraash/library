import { z } from 'zod';

const metaEnv = import.meta.env;

const clientEnvSchema = z.object({
    CLIENT_API_URL: z.url(),
});

const parsedEnv = clientEnvSchema.safeParse(metaEnv);

if (!parsedEnv.success) {
    throw new Error(
        `Invalid client environment:\n${z.prettifyError(parsedEnv.error)}`,
    );
}

export const config = {
    apiUrl: parsedEnv.data.CLIENT_API_URL,
} as const;
