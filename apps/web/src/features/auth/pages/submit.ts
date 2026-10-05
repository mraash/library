import { ApiError } from '../../../lib/api';

/** The API answers a log in by an unconfirmed account with this status. */
export const UNCONFIRMED_EMAIL_STATUS = 403;

export interface FormError {
    readonly status: number | null;
    readonly message: string;
}

/** Turns whatever a request threw into something a form can show. */
export function toFormError(error: unknown): FormError {
    if (error instanceof ApiError) {
        return { status: error.status, message: error.message };
    }

    return {
        status: null,
        message:
            error instanceof Error ? error.message : 'Something went wrong',
    };
}
