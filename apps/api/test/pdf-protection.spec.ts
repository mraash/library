import { describe, expect, it } from 'vitest';

import { findPdfProtection } from '../src/features/metadata/file-metadata/pdf-protection';
import {
    encryptedPdf,
    pdfWithSecurityHandler,
    pdfWithSignatureField,
} from './pdf-samples';

describe('PDF protection', () => {
    it('finds encryption in a document that opens without a password', async () => {
        expect(await findPdfProtection(await encryptedPdf())).toBe('encrypted');
    });

    it('finds encryption in a document that asks for a password', async () => {
        expect(
            await findPdfProtection(await pdfWithSecurityHandler('Standard')),
        ).toBe('encrypted');
    });

    it('finds the encryption of a DRM scheme', async () => {
        expect(
            await findPdfProtection(
                await pdfWithSecurityHandler('EBX_HANDLER'),
            ),
        ).toBe('encrypted');
    });

    it('finds a signature', async () => {
        expect(await findPdfProtection(await pdfWithSignatureField(true))).toBe(
            'signed',
        );
    });

    it('lets through a signature field nobody has signed', async () => {
        expect(
            await findPdfProtection(await pdfWithSignatureField(false)),
        ).toBeNull();
    });

    it('finds nothing in a file that is not a PDF', async () => {
        expect(await findPdfProtection(Buffer.from('not a PDF'))).toBeNull();
    });
});
