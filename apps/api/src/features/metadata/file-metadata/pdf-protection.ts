import { PDFDocument } from 'pdf-lib';

import { loadPdfJs } from './pdf-js';

/** What keeps the application from changing a PDF. */
export type PdfProtection = 'encrypted' | 'signed';

/**
 * Whether the document is encrypted, even when it opens without a password,
 * or carries a digital signature, which any change would break. Null when it
 * is neither, or when it cannot be read as a PDF at all.
 */
export async function findPdfProtection(
    data: Buffer,
): Promise<PdfProtection | null> {
    const pdf = await loadPdfJs();
    const loadingTask = pdf.getDocument({
        // pdf.js may take over the buffer it is given, so it gets a copy.
        data: new Uint8Array(data),
        verbosity: pdf.VerbosityLevel.ERRORS,
    });

    try {
        const document = await loadingTask.promise;
        const { info } = await document.getMetadata();

        if (hasEncryptFilter(info)) {
            return 'encrypted';
        }

        return (await document.getSignatures()) === null ? null : 'signed';
    } catch (error) {
        if (error instanceof pdf.PasswordException) {
            return 'encrypted';
        }

        // pdf.js cannot open what a DRM scheme of its own encrypts.
        return (await declaresEncryption(data)) ? 'encrypted' : null;
    } finally {
        await loadingTask.destroy();
    }
}

function hasEncryptFilter(info: object): boolean {
    return 'EncryptFilterName' in info && info.EncryptFilterName !== null;
}

async function declaresEncryption(data: Buffer): Promise<boolean> {
    try {
        const document = await PDFDocument.load(data, {
            ignoreEncryption: true,
            updateMetadata: false,
        });

        return document.isEncrypted;
    } catch {
        return false;
    }
}
