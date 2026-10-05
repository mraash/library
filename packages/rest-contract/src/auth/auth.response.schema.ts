import { z } from 'zod';

import { emailSchema } from './field.schema.js';
import { sessionSchema } from './session.schema.js';

/**
 * The answer to every request that sends an email. The client counts down the
 * returned seconds before it offers to send another one.
 */
export const emailDeliverySchema = z.object({
    retryAfterSeconds: z.int().positive(),
});

export type EmailDelivery = z.infer<typeof emailDeliverySchema>;

/**
 * Following a confirmation link has three outcomes the client draws
 * differently. A token that was never issued is reported as `expired` with no
 * address, because the API cannot tell whom it was meant for.
 */
export const emailConfirmationResultSchema = z.discriminatedUnion('status', [
    z.object({
        status: z.literal('confirmed'),
        session: sessionSchema,
    }),
    z.object({
        status: z.literal('already-confirmed'),
    }),
    z.object({
        status: z.literal('expired'),
        email: emailSchema.nullable(),
    }),
]);

export type EmailConfirmationResult = z.infer<
    typeof emailConfirmationResultSchema
>;

/**
 * Outcomes are wrapped in an object because a response body is always an
 * object, never a bare union.
 */
export const emailConfirmationResponseSchema = z.object({
    result: emailConfirmationResultSchema,
});

export type EmailConfirmationResponse = z.infer<
    typeof emailConfirmationResponseSchema
>;

/** Whether a reset link still works, and whom it belongs to. */
export const passwordResetTicketSchema = z.discriminatedUnion('status', [
    z.object({
        status: z.literal('valid'),
        email: emailSchema,
    }),
    z.object({
        status: z.literal('expired'),
    }),
]);

export type PasswordResetTicket = z.infer<typeof passwordResetTicketSchema>;

export const passwordResetTicketResponseSchema = z.object({
    result: passwordResetTicketSchema,
});

export type PasswordResetTicketResponse = z.infer<
    typeof passwordResetTicketResponseSchema
>;

export const passwordResetResultSchema = z.discriminatedUnion('status', [
    z.object({
        status: z.literal('reset'),
        session: sessionSchema,
    }),
    z.object({
        status: z.literal('expired'),
    }),
]);

export type PasswordResetResult = z.infer<typeof passwordResetResultSchema>;

export const passwordResetResultResponseSchema = z.object({
    result: passwordResetResultSchema,
});

export type PasswordResetResultResponse = z.infer<
    typeof passwordResetResultResponseSchema
>;
