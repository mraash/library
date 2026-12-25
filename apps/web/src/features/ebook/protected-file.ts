import {
    ENCRYPTED_PDF_MESSAGE,
    SIGNED_PDF_MESSAGE,
} from '@coorpus/rest-contract';

import { ApiError } from '../../lib/api';
import { toFormError } from '../../lib/forms';
import { showNotification } from '../notifications/notification.store';

/** Whether the API refused the file for being encrypted or signed. */
export function isProtectedFileError(error: unknown): boolean {
    return (
        error instanceof ApiError &&
        (error.message === ENCRYPTED_PDF_MESSAGE ||
            error.message === SIGNED_PDF_MESSAGE)
    );
}

/** Tells the user which file was refused, and why. */
export function notifyFileRefused(filename: string, error: unknown): void {
    showNotification(`${filename}: ${toFormError(error).message}`);
}
