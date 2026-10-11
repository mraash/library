import { t } from '@lingui/core/macro';

import { ApiError } from './api';
import { localizeMessage } from './validation';

export interface FormError {
    readonly status: number | null;
    readonly message: string;
}

/** Turns whatever a request threw into something a form can show. */
export function toFormError(error: unknown): FormError {
    if (error instanceof ApiError) {
        return {
            status: error.status,
            message: localizeMessage(error.message),
        };
    }

    return {
        status: null,
        message:
            error instanceof Error
                ? error.message
                : t({
                      id: 'common.somethingWentWrong',
                      message: 'Something went wrong',
                  }),
    };
}
