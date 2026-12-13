import {
    PDFDict,
    PDFDocument,
    PDFHexString,
    PDFName,
    type PDFObject,
    PDFString,
} from 'pdf-lib';

import {
    EMPTY_FILE_METADATA,
    type FileMetadata,
    type FileMetadataHandler,
} from './file-metadata';
import { normalizeFileMetadata } from './normalize';

const TITLE = 'Title';
const AUTHOR = 'Author';
const SUBJECT = 'Subject';
const KEYWORDS = 'Keywords';
const LANGUAGE = 'Lang';

/** Info entries the PDF format defines; any other entry is a custom field. */
const STANDARD_INFO_KEYS: readonly string[] = [
    TITLE,
    AUTHOR,
    SUBJECT,
    KEYWORDS,
    'Creator',
    'Producer',
    'CreationDate',
    'ModDate',
    'Trapped',
];

/** Several authors share the one Author entry, separated like this. */
const AUTHOR_SEPARATOR = '; ';

/**
 * PDF: the document information dictionary (title, author, subject as the
 * description, keywords as tags, custom entries) and the catalog's language.
 * The format has no place for the publisher, year, ISBN or series. An
 * encrypted document is neither read nor changed.
 */
export class PdfMetadataHandler implements FileMetadataHandler {
    public async read(data: Buffer): Promise<FileMetadata> {
        const document = await load(data);

        if (document.isEncrypted) {
            return EMPTY_FILE_METADATA;
        }

        const info = infoDictOf(document);

        return normalizeFileMetadata({
            title: document.getTitle() ?? null,
            authors: (document.getAuthor() ?? '').split(/[;&]/),
            language: textOf(document.catalog.get(PDFName.of(LANGUAGE))),
            description: document.getSubject() ?? null,
            tags: splitKeywords(document.getKeywords() ?? ''),
            custom:
                info === null
                    ? []
                    : info
                          .entries()
                          .map(([key, value]) => ({
                              name: key.decodeText(),
                              value: textOf(value) ?? '',
                          }))
                          .filter(
                              (entry) =>
                                  !STANDARD_INFO_KEYS.includes(entry.name),
                          ),
        });
    }

    public async write(data: Buffer, metadata: FileMetadata): Promise<Buffer> {
        const document = await load(data);

        if (document.isEncrypted) {
            return data;
        }

        const info = infoDictOf(document) ?? createInfoDict(document);

        setOrDelete(info, TITLE, metadata.title);
        setOrDelete(
            info,
            AUTHOR,
            metadata.authors.length === 0
                ? null
                : metadata.authors.join(AUTHOR_SEPARATOR),
        );
        setOrDelete(info, SUBJECT, metadata.description);
        setOrDelete(
            info,
            KEYWORDS,
            metadata.tags.length === 0 ? null : metadata.tags.join(', '),
        );

        for (const field of metadata.custom) {
            if (!STANDARD_INFO_KEYS.includes(field.name)) {
                setOrDelete(info, field.name, field.value);
            }
        }

        setOrDelete(document.catalog, LANGUAGE, metadata.language);

        return Buffer.from(await document.save());
    }

    /**
     * A PDF names no cover image; its first page would have to be rendered.
     * NOTE: rendering the first page is left to a later step.
     */
    public readCover(): Promise<Buffer | null> {
        return Promise.resolve(null);
    }
}

/**
 * Keywords are commonly separated by commas or semicolons, but some tools
 * (pdf-lib among them) separate them by spaces.
 */
function splitKeywords(keywords: string): string[] {
    return /[,;]/.test(keywords)
        ? keywords.split(/[,;]/)
        : keywords.split(/\s+/);
}

function load(data: Buffer): Promise<PDFDocument> {
    return PDFDocument.load(data, {
        ignoreEncryption: true,
        // Leave Producer and the dates as the file has them.
        updateMetadata: false,
    });
}

function infoDictOf(document: PDFDocument): PDFDict | null {
    const reference = document.context.trailerInfo.Info;
    const info =
        reference === undefined
            ? undefined
            : document.context.lookup(reference);

    return info instanceof PDFDict ? info : null;
}

function createInfoDict(document: PDFDocument): PDFDict {
    const info = document.context.obj({});

    document.context.trailerInfo.Info = document.context.register(info);

    return info;
}

function setOrDelete(dict: PDFDict, key: string, value: string | null): void {
    if (value === null) {
        dict.delete(PDFName.of(key));
    } else {
        dict.set(PDFName.of(key), PDFHexString.fromText(value));
    }
}

function textOf(value: PDFObject | undefined): string | null {
    return value instanceof PDFString || value instanceof PDFHexString
        ? value.decodeText()
        : null;
}
