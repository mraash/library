import { extname } from 'node:path';

import { EbookFormat } from '@coorpus/prisma-client';
import { ebookFormatSchema } from '@coorpus/rest-contract';
import { BadRequestException } from '@nestjs/common';
import type { z } from 'zod';

export type WireEbookFormat = z.infer<typeof ebookFormatSchema>;

interface FormatInfo {
    readonly wire: WireEbookFormat;
    readonly stored: EbookFormat;
    readonly extension: string;
    readonly mimeTypes: readonly string[];
    readonly contentType: string;
}

/** E-02 accepts only E-04's "full support" formats; the rest is later work. */
const FORMATS: readonly FormatInfo[] = [
    {
        wire: 'pdf',
        stored: EbookFormat.PDF,
        extension: '.pdf',
        mimeTypes: ['application/pdf'],
        contentType: 'application/pdf',
    },
    {
        wire: 'epub',
        stored: EbookFormat.EPUB,
        extension: '.epub',
        mimeTypes: ['application/epub+zip'],
        contentType: 'application/epub+zip',
    },
    {
        wire: 'fb2',
        stored: EbookFormat.FB2,
        extension: '.fb2',
        mimeTypes: [
            'application/x-fictionbook+xml',
            'application/xml',
            'text/xml',
        ],
        contentType: 'application/x-fictionbook+xml',
    },
];

/** Detects the format of an uploaded file by extension, falling back to MIME. */
export function detectFormat(filename: string, mimeType: string): FormatInfo {
    const extension = extname(filename).toLowerCase();
    const found = FORMATS.find(
        (format) =>
            format.extension === extension ||
            format.mimeTypes.includes(mimeType),
    );

    if (found === undefined) {
        throw new BadRequestException(
            'Only pdf, epub and fb2 files are supported',
        );
    }

    return found;
}

export function formatInfoForStored(stored: EbookFormat): FormatInfo {
    const found = FORMATS.find((format) => format.stored === stored);

    if (found === undefined) {
        // Every value of the enum is listed above, so this cannot happen.
        throw new Error(`Unknown stored e-book format: ${stored}`);
    }

    return found;
}

export function storedFormatForWire(wire: WireEbookFormat): EbookFormat {
    const found = FORMATS.find((format) => format.wire === wire);

    if (found === undefined) {
        // Every value of the wire enum is listed above, so this cannot happen.
        throw new Error(`Unknown e-book format: ${wire}`);
    }

    return found.stored;
}

export function toWireFormat(
    stored: EbookFormat | null,
): WireEbookFormat | null {
    return stored === null ? null : formatInfoForStored(stored).wire;
}
