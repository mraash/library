import type { CoverPlacement } from '@coorpus/rest-contract';
import {
    decodePDFRawStream,
    PDFDict,
    PDFDocument,
    PDFHexString,
    type PDFImage,
    PDFName,
    type PDFObject,
    type PDFPage,
    PDFRawStream,
    PDFRef,
    PDFString,
} from 'pdf-lib';

import { type CoverImage, JPEG_IMAGE, PNG_IMAGE } from './cover-image';
import {
    EMPTY_FILE_METADATA,
    type FileMetadata,
    type FileMetadataHandler,
    joinPublishers,
    SERIES_NAME,
    SERIES_NUMBER_NAME,
    splitPublishers,
} from './file-metadata';
import { normalizeFileMetadata } from './normalize';
import { renderFirstPage } from './pdf-cover';
import { readXmp } from './pdf-xmp';

const TITLE = 'Title';
const AUTHOR = 'Author';
const SUBJECT = 'Subject';
const KEYWORDS = 'Keywords';

/**
 * Info entries of the application's own, as the format defines none for
 * these fields. They are named as the fields are, and no custom field can
 * have the name of a default one.
 */
const PUBLISHER = 'Publisher';
const YEAR = 'Year';
const ISBN = 'ISBN';
const OWN_INFO_KEYS: readonly string[] = [
    PUBLISHER,
    YEAR,
    ISBN,
    SERIES_NAME,
    SERIES_NUMBER_NAME,
];

/** Entries of the document catalog. */
const LANGUAGE = 'Lang';
const XMP = 'Metadata';

/** Info entries the PDF format defines, which are never custom fields. */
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
 * PDF: the document information dictionary (Info) holds every field but the
 * language, which has its place in the catalog. A PDF may describe itself a
 * second time, in an XMP packet. Fields that Info lacks are read from it,
 * and writing removes it, so that the file never holds two versions of its
 * metadata. An encrypted document is neither read nor changed.
 */
export class PdfMetadataHandler implements FileMetadataHandler {
    public async read(data: Buffer): Promise<FileMetadata> {
        const document = await load(data);

        if (document.isEncrypted) {
            return EMPTY_FILE_METADATA;
        }

        return withMissingFrom(readInfo(document), readXmpOf(document));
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

        // Another program may have written these in another letter case.
        for (const key of info.keys()) {
            if (ownInfoKeyOf(key) !== null) {
                info.delete(key);
            }
        }

        setOrDelete(info, PUBLISHER, joinPublishers(metadata.publisher));
        setOrDelete(info, YEAR, metadata.year?.toString() ?? null);
        setOrDelete(info, ISBN, metadata.isbn);
        setOrDelete(info, SERIES_NAME, metadata.series);
        setOrDelete(
            info,
            SERIES_NUMBER_NAME,
            metadata.seriesNumber?.toString() ?? null,
        );

        for (const field of metadata.custom) {
            if (!STANDARD_INFO_KEYS.includes(field.name)) {
                setOrDelete(info, field.name, field.value);
            }
        }

        setOrDelete(document.catalog, LANGUAGE, metadata.language);
        removeXmp(document);

        return Buffer.from(await document.save());
    }

    /** A PDF names no cover image, so its first page is drawn as one. */
    public readCover(data: Buffer): Promise<Buffer | null> {
        return renderFirstPage(data);
    }

    /**
     * The image becomes a page of its own, as wide as the current first
     * page and as high as the image's proportions make it. It replaces the
     * first page or goes before it.
     */
    public async writeCover(
        data: Buffer,
        cover: CoverImage,
        placement: CoverPlacement,
    ): Promise<Buffer> {
        const document = await load(data);

        if (document.isEncrypted) {
            throw new Error('An encrypted PDF cannot be changed');
        }

        if (document.getPageCount() === 0) {
            throw new Error('The PDF has no pages');
        }

        const image = await embedImage(document, cover);
        const width = displayedWidth(document.getPage(0));
        const height = (width * image.height) / image.width;

        if (placement === 'replace') {
            document.removePage(0);
        }

        document
            .insertPage(0, [width, height])
            .drawImage(image, { x: 0, y: 0, width, height });

        return Buffer.from(await document.save());
    }
}

function readInfo(document: PDFDocument): FileMetadata {
    const entries = infoDictOf(document)?.entries() ?? [];
    const own = new Map<string, string>();
    const custom: { name: string; value: string }[] = [];

    for (const [key, object] of entries) {
        const name = key.decodeText();
        const ownKey = ownInfoKeyOf(key);
        const value = textOf(object) ?? '';

        if (ownKey !== null) {
            own.set(ownKey, value);
        } else if (!STANDARD_INFO_KEYS.includes(name)) {
            custom.push({ name, value });
        }
    }

    const isbn = own.get(ISBN);

    return normalizeFileMetadata({
        title: document.getTitle() ?? null,
        authors: (document.getAuthor() ?? '').split(/[;&]/),
        language: textOf(document.catalog.get(PDFName.of(LANGUAGE))),
        publisher: splitPublishers(own.get(PUBLISHER) ?? null),
        date: own.get(YEAR) ?? null,
        isbnCandidates: isbn === undefined ? [] : [isbn],
        series: own.get(SERIES_NAME) ?? null,
        seriesNumber: own.get(SERIES_NUMBER_NAME) ?? null,
        description: document.getSubject() ?? null,
        tags: splitKeywords(document.getKeywords() ?? ''),
        custom,
    });
}

/** The application's own Info key that this one is, ignoring case. */
function ownInfoKeyOf(key: PDFName): string | null {
    const name = key.decodeText().toLowerCase();

    return OWN_INFO_KEYS.find((own) => own.toLowerCase() === name) ?? null;
}

/** An XMP packet that cannot be read is as good as none: Info still counts. */
function readXmpOf(document: PDFDocument): FileMetadata {
    try {
        const stream = document.catalog.lookup(PDFName.of(XMP));

        return stream instanceof PDFRawStream
            ? readXmp(
                  Buffer.from(decodePDFRawStream(stream).decode()).toString(
                      'utf8',
                  ),
              )
            : EMPTY_FILE_METADATA;
    } catch {
        return EMPTY_FILE_METADATA;
    }
}

/** The metadata, its empty default fields filled from the other one. */
function withMissingFrom(
    metadata: FileMetadata,
    other: FileMetadata,
): FileMetadata {
    return {
        title: metadata.title ?? other.title,
        authors: metadata.authors.length > 0 ? metadata.authors : other.authors,
        language: metadata.language ?? other.language,
        publisher:
            metadata.publisher.length > 0
                ? metadata.publisher
                : other.publisher,
        year: metadata.year ?? other.year,
        isbn: metadata.isbn ?? other.isbn,
        series: metadata.series ?? other.series,
        seriesNumber: metadata.seriesNumber ?? other.seriesNumber,
        description: metadata.description ?? other.description,
        tags: metadata.tags.length > 0 ? metadata.tags : other.tags,
        custom: metadata.custom,
    };
}

/** Removes the document's XMP packet; those of its images stay. */
function removeXmp(document: PDFDocument): void {
    const key = PDFName.of(XMP);
    const reference = document.catalog.get(key);

    document.catalog.delete(key);

    if (reference instanceof PDFRef) {
        document.context.delete(reference);
    }
}

function embedImage(
    document: PDFDocument,
    cover: CoverImage,
): Promise<PDFImage> {
    switch (cover.type.mediaType) {
        case JPEG_IMAGE.mediaType:
            return document.embedJpg(cover.data);
        case PNG_IMAGE.mediaType:
            return document.embedPng(cover.data);
        default:
            throw new Error(
                `A PDF page cannot be drawn from ${cover.type.mediaType}`,
            );
    }
}

/** The page's visible width, as a reader shows it, rotation included. */
function displayedWidth(page: PDFPage): number {
    const { width, height } = page.getCropBox();
    const quarterTurns = Math.round(page.getRotation().angle / 90);

    return Math.abs(quarterTurns) % 2 === 1 ? height : width;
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
