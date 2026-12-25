import { EbookFormat } from '@coorpus/prisma-client';
import {
    ENCRYPTED_PDF_MESSAGE,
    SIGNED_PDF_MESSAGE,
} from '@coorpus/rest-contract';
import { UnprocessableEntityException } from '@nestjs/common';

import {
    findPdfProtection,
    type PdfProtection,
} from '../metadata/file-metadata/pdf-protection';

const REFUSAL_MESSAGES: Readonly<Record<PdfProtection, string>> = {
    encrypted: ENCRYPTED_PDF_MESSAGE,
    signed: SIGNED_PDF_MESSAGE,
};

/**
 * Refuses an encrypted or signed PDF: metadata and covers are written into
 * the stored file, which such a file does not allow.
 */
export async function ensureNotProtected(
    format: EbookFormat,
    data: Buffer,
): Promise<void> {
    if (format !== EbookFormat.PDF) {
        return;
    }

    const protection = await findPdfProtection(data);

    if (protection !== null) {
        throw new UnprocessableEntityException(REFUSAL_MESSAGES[protection]);
    }
}
