import { z } from 'zod';

const SECONDS_PER_MINUTE = 60;
const SECONDS_PER_HOUR = 60 * SECONDS_PER_MINUTE;
const SECONDS_PER_DAY = 24 * SECONDS_PER_HOUR;

const secondsSchema = z.coerce.number().int().positive();

const flagSchema = z
    .enum(['true', 'false'])
    .transform((value) => value === 'true');

/**
 * Every variable the API reads. Validation runs once at boot, so a missing
 * secret stops the process instead of surfacing as a runtime failure later.
 */
export const envSchema = z.object({
    NODE_ENV: z
        .enum(['development', 'test', 'production'])
        .default('development'),
    API_PORT: z.coerce.number().int().positive().default(3000),
    DATABASE_URL: z.string().min(1),
    /** Origin of the client; also the base of every link sent by email. */
    WEB_ORIGIN: z.url(),
    /**
     * Reverse proxies in front of the API whose X-Forwarded-For Express may
     * believe. Zero trusts none, so a client cannot fake its address; behind
     * a proxy it must match the number of proxies, or every request carries
     * the proxy's address and the per-IP throttling counts all clients as one.
     */
    TRUST_PROXY_HOPS: z.coerce.number().int().nonnegative().default(0),

    JWT_ACCESS_SECRET: z.string().min(32),
    ACCESS_TOKEN_TTL_SECONDS: secondsSchema.default(15 * SECONDS_PER_MINUTE),
    REFRESH_TOKEN_TTL_SECONDS: secondsSchema.default(30 * SECONDS_PER_DAY),
    EMAIL_CONFIRMATION_TTL_SECONDS: secondsSchema.default(SECONDS_PER_DAY),
    PASSWORD_RESET_TTL_SECONDS: secondsSchema.default(SECONDS_PER_HOUR),
    /** How long a client has to wait before it may ask for another email. */
    EMAIL_RESEND_COOLDOWN_SECONDS: secondsSchema.default(SECONDS_PER_MINUTE),

    MAIL_HOST: z.string().min(1),
    MAIL_PORT: z.coerce.number().int().positive(),
    MAIL_SECURE: flagSchema.default(false),
    /** Empty for Mailpit, which takes no credentials. */
    MAIL_USER: z.string().default(''),
    MAIL_PASSWORD: z.string().default(''),
    MAIL_FROM: z.string().min(1),

    GOOGLE_CLIENT_ID: z.string().min(1),
    GOOGLE_CLIENT_SECRET: z.string().min(1),
    GOOGLE_CALLBACK_URL: z.url(),
    /**
     * Google's own endpoints when unset. Set, all three point sign-in at a
     * stand-in, such as the mock server Docker Compose runs locally.
     */
    GOOGLE_AUTHORIZATION_URL: z.url().optional(),
    GOOGLE_TOKEN_URL: z.url().optional(),
    GOOGLE_USER_PROFILE_URL: z.url().optional(),

    /** Where uploaded e-book files are kept; relative to the API process. */
    FILE_STORAGE_ROOT: z.string().min(1).default('./storage'),
});

const GOOGLE_ENDPOINT_KEYS = [
    'GOOGLE_AUTHORIZATION_URL',
    'GOOGLE_TOKEN_URL',
    'GOOGLE_USER_PROFILE_URL',
] as const;

/**
 * The Google endpoints are replaced together or not at all: a mix would send
 * the browser to one provider and the API's requests to another.
 */
const envWithGoogleEndpointsSchema = envSchema.superRefine((env, context) => {
    const setCount = GOOGLE_ENDPOINT_KEYS.filter(
        (key) => env[key] !== undefined,
    ).length;

    if (setCount !== 0 && setCount !== GOOGLE_ENDPOINT_KEYS.length) {
        context.addIssue({
            code: 'custom',
            path: [...GOOGLE_ENDPOINT_KEYS],
            message: `Set all of ${GOOGLE_ENDPOINT_KEYS.join(', ')}, or none`,
        });
    }
});

export type Env = z.infer<typeof envSchema>;

export function validateEnv(raw: Record<string, unknown>): Env {
    const parsed = envWithGoogleEndpointsSchema.safeParse(raw);

    if (!parsed.success) {
        throw new Error(
            `Invalid API environment:\n${z.prettifyError(parsed.error)}`,
        );
    }

    return parsed.data;
}
