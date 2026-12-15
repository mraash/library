import {
    type Account,
    accountSchema,
    type CredentialsRequest,
    emailConfirmationResponseSchema,
    type EmailConfirmationResult,
    type EmailDelivery,
    emailDeliverySchema,
    type PasswordChangeRequest,
    type PasswordResetResult,
    passwordResetResultResponseSchema,
    type PasswordResetTicket,
    passwordResetTicketResponseSchema,
    type PasswordSetRequest,
    type Session,
    sessionSchema,
    type User,
    userSchema,
} from '@coorpus/rest-contract';
import { z } from 'zod';

import { apiRequest } from '../../lib/api';
import { config } from '../../lib/config';

/** Where the browser goes to start Google sign-in. */
export const GOOGLE_SIGN_IN_URL = `${config.apiUrl}/auth/google`;

export function signUp(request: CredentialsRequest): Promise<EmailDelivery> {
    return apiRequest({
        path: '/auth/sign-up',
        method: 'POST',
        body: request,
        schema: emailDeliverySchema,
    });
}

export function logIn(request: CredentialsRequest): Promise<Session> {
    return apiRequest({
        path: '/auth/log-in',
        method: 'POST',
        body: request,
        schema: sessionSchema,
    });
}

export function refreshSession(refreshToken: string): Promise<Session> {
    return apiRequest({
        path: '/auth/refresh',
        method: 'POST',
        body: { refreshToken },
        schema: sessionSchema,
    });
}

export function logOut(refreshToken: string): Promise<void> {
    return apiRequest({
        path: '/auth/log-out',
        method: 'POST',
        body: { refreshToken },
        schema: z.void(),
    });
}

export function resendEmailConfirmation(email: string): Promise<EmailDelivery> {
    return apiRequest({
        path: '/auth/email-confirmations/resend',
        method: 'POST',
        body: { email },
        schema: emailDeliverySchema,
    });
}

export async function confirmEmail(
    token: string,
): Promise<EmailConfirmationResult> {
    const response = await apiRequest({
        path: '/auth/email-confirmations',
        method: 'POST',
        body: { token },
        schema: emailConfirmationResponseSchema,
    });

    return response.result;
}

export function requestPasswordReset(email: string): Promise<EmailDelivery> {
    return apiRequest({
        path: '/auth/password-resets',
        method: 'POST',
        body: { email },
        schema: emailDeliverySchema,
    });
}

export async function inspectPasswordReset(
    token: string,
): Promise<PasswordResetTicket> {
    const response = await apiRequest({
        path: `/auth/password-resets/${encodeURIComponent(token)}`,
        schema: passwordResetTicketResponseSchema,
    });

    return response.result;
}

export async function completePasswordReset(
    token: string,
    password: string,
): Promise<PasswordResetResult> {
    const response = await apiRequest({
        path: `/auth/password-resets/${encodeURIComponent(token)}`,
        method: 'POST',
        body: { password },
        schema: passwordResetResultResponseSchema,
    });

    return response.result;
}

/** For an account that only signs in through Google. */
export function setPassword(
    request: PasswordSetRequest,
    accessToken: string,
): Promise<void> {
    return apiRequest({
        path: '/auth/password',
        method: 'POST',
        body: request,
        schema: z.void(),
        accessToken,
    });
}

/** Answers with a new session: the API ends every other one. */
export function changePassword(
    request: PasswordChangeRequest,
    accessToken: string,
): Promise<Session> {
    return apiRequest({
        path: '/auth/password',
        method: 'PUT',
        body: request,
        schema: sessionSchema,
        accessToken,
    });
}

export function fetchCurrentUser(accessToken: string): Promise<User> {
    return apiRequest({
        path: '/auth/me',
        schema: userSchema,
        accessToken,
    });
}

/** The same endpoint as fetchCurrentUser, read with everything it returns. */
export function fetchAccount(accessToken: string): Promise<Account> {
    return apiRequest({
        path: '/auth/me',
        schema: accountSchema,
        accessToken,
    });
}
