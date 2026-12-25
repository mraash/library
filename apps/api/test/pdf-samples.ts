import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

import { PDFDocument, PDFHexString, PDFName, PDFString } from 'pdf-lib';

/** Where a signature field that shows nothing on the page sits. */
const INVISIBLE_RECTANGLE = [0, 0, 0, 0];

/** Encrypted with an owner password only, so it opens without one. */
export function encryptedPdf(): Promise<Buffer> {
    return readFile(join(__dirname, 'fixtures', 'encrypted.pdf'));
}

/** Declares the given security handler; nothing in it is really encrypted. */
export async function pdfWithSecurityHandler(name: string): Promise<Buffer> {
    const document = await onePage();
    const { context } = document;

    context.trailerInfo.Encrypt = context.register(
        context.obj({
            Filter: name,
            V: 2,
            R: 3,
            Length: 128,
            P: -44,
            O: PDFHexString.of('00'.repeat(32)),
            U: PDFHexString.of('00'.repeat(32)),
        }),
    );
    context.trailerInfo.ID = context.obj([
        PDFHexString.of('00'.repeat(16)),
        PDFHexString.of('00'.repeat(16)),
    ]);

    return Buffer.from(await document.save({ useObjectStreams: false }));
}

/** Has a signature field, either signed or still waiting for a signature. */
export async function pdfWithSignatureField(signed: boolean): Promise<Buffer> {
    const document = await onePage();
    const { context } = document;
    const field = context.obj({
        Type: 'Annot',
        Subtype: 'Widget',
        FT: 'Sig',
        T: PDFString.of('Signature1'),
        Rect: INVISIBLE_RECTANGLE,
    });

    if (signed) {
        field.set(
            PDFName.of('V'),
            context.register(
                context.obj({
                    Type: 'Sig',
                    Filter: 'Adobe.PPKLite',
                    SubFilter: 'adbe.pkcs7.detached',
                    ByteRange: [0, 10, 20, 10],
                    Contents: PDFHexString.of('00'),
                }),
            ),
        );
    }

    document.catalog.set(
        PDFName.of('AcroForm'),
        context.obj({ SigFlags: 3, Fields: [context.register(field)] }),
    );

    return Buffer.from(await document.save());
}

async function onePage(): Promise<PDFDocument> {
    const document = await PDFDocument.create();

    document.addPage([595, 842]);

    return document;
}
