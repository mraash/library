import { z } from 'zod';

import {
    emailInputSchema,
    opaqueTokenSchema,
    passwordSchema,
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
