import { z } from 'zod';

const EMAIL_MAX_LENGTH = 254;

export const PASSWORD_MIN_LENGTH = 8;
const PASSWORD_MAX_LENGTH = 128;

/**
 * Accepted email input: surrounding spaces are dropped and the address is
 * lowercased, so one address can only ever be stored one way.
 */
export const emailInputSchema = z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email().max(EMAIL_MAX_LENGTH));

/** An email address that the API returns; already normalised when stored. */
export const emailSchema = z.email().max(EMAIL_MAX_LENGTH);

export const passwordSchema = z
    .string()
    .min(PASSWORD_MIN_LENGTH)
    .max(PASSWORD_MAX_LENGTH);

/**
 * A password the user already has. It may predate the current minimum length,
 * so only an empty value and one too long to be any password are refused.
 */
export const storedPasswordSchema = z.string().min(1).max(PASSWORD_MAX_LENGTH);

export const opaqueTokenSchema = z.string().min(1);
