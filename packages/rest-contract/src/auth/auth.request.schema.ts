import { z } from 'zod';

import {
    emailInputSchema,
    opaqueTokenSchema,
    passwordSchema,
    storedPasswordSchema,
} from './field.schema.js';

export const credentialsRequestSchema = z.object({
    email: emailInputSchema,
    password: passwordSchema,
});

export type CredentialsRequest = z.infer<typeof credentialsRequestSchema>;

/** What a form holds before the schema normalises it. */
export type CredentialsInput = z.input<typeof credentialsRequestSchema>;

/** Used by both "resend the confirmation" and "send a reset link". */
export const emailRequestSchema = z.object({
    email: emailInputSchema,
});

export type EmailRequest = z.infer<typeof emailRequestSchema>;

export type EmailInput = z.input<typeof emailRequestSchema>;

export const refreshTokenRequestSchema = z.object({
    refreshToken: opaqueTokenSchema,
});

export type RefreshTokenRequest = z.infer<typeof refreshTokenRequestSchema>;

export const emailConfirmationRequestSchema = z.object({
    token: opaqueTokenSchema,
});

export type EmailConfirmationRequest = z.infer<
    typeof emailConfirmationRequestSchema
>;

export const passwordResetRequestSchema = z.object({
    password: passwordSchema,
});

export type PasswordResetRequest = z.infer<typeof passwordResetRequestSchema>;

/**
 * Changing the password while signed in. The current password is checked
 * against the stored one, so only its length is limited here.
 */
export const passwordChangeRequestSchema = z.object({
    currentPassword: storedPasswordSchema,
    newPassword: passwordSchema,
});

export type PasswordChangeRequest = z.infer<typeof passwordChangeRequestSchema>;

/** Giving a password to an account that only signs in through Google. */
export const passwordSetRequestSchema = z.object({
    newPassword: passwordSchema,
});

export type PasswordSetRequest = z.infer<typeof passwordSetRequestSchema>;
