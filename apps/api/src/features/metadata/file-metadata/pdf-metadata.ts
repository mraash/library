import type { CoverPlacement } from '@coorpus/rest-contract';
import {
    PDFDict,
    PDFDocument,
    PDFHexString,
    type PDFImage,
    PDFName,
    type PDFObject,
    type PDFPage,
    PDFString,
} from 'pdf-lib';

import { type CoverImage, JPEG_IMAGE, PNG_IMAGE } from './cover-image';
import {
    EMPTY_FILE_METADATA,
    type FileMetadata,
    type FileMetadataHandler,
} from './file-metadata';
import { normalizeFileMetadata } from './normalize';
import { renderFirstPage } from './pdf-cover';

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
