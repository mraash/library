import type {
    CoverPlacement,
    DefaultMetadataFieldKey,
} from '@coorpus/rest-contract';

import type { CoverImage } from './cover-image';

/**
 * Metadata as an e-book file carries it, already normalised to what the
 * application stores: invalid values are dropped, lists are deduplicated.
 */
export interface FileMetadata {
    readonly title: string | null;
    readonly authors: readonly string[];
    /** ISO 639 code. */
    readonly language: string | null;
    readonly publisher: string | null;
    readonly year: number | null;
    /** Digits only, with an optional trailing X. */
    readonly isbn: string | null;
    readonly series: string | null;
    readonly seriesNumber: number | null;
    /** Plain text. */
    readonly description: string | null;
    readonly tags: readonly string[];
    /** Fields the format holds under a name of its own. */
    readonly custom: readonly FileCustomField[];
}

/**
 * A named field in the file. When writing, a null value removes the field
 * from the file; a field not listed at all is left as the file has it.
 */
export interface FileCustomField {
    readonly name: string;
    readonly value: string | null;
}

/**
 * What the application calls the series in a format that has no place of its
 * own for it. They are the names of the fields, which no custom field can
 * have; they are read in any letter case.
 */
export const SERIES_NAME = 'Series';
export const SERIES_NUMBER_NAME = 'Series number';

/** Reads and writes the metadata of one file format. */
export interface FileMetadataHandler {
    read(data: Buffer): Promise<FileMetadata>;
    /**
     * Returns the file with its metadata replaced. A required field the
     * application has no value for keeps the value the file has.
     */
    write(data: Buffer, metadata: FileMetadata): Promise<Buffer>;
    /**
     * The bytes of the cover image the file names, or null when it names
     * none. The bytes are not checked to be an image.
     */
    readCover(data: Buffer): Promise<Buffer | null>;
    /**
     * Returns the file with the image as its cover: in place of the current
     * cover (in a PDF, the first page), or, in a PDF only, added as a new
     * first page. Throws when the file cannot be changed.
     */
    writeCover(
        data: Buffer,
        cover: CoverImage,
        placement: CoverPlacement,
    ): Promise<Buffer>;
}

export const EMPTY_FILE_METADATA: FileMetadata = {
    title: null,
    authors: [],
    language: null,
    publisher: null,
    year: null,
    isbn: null,
    series: null,
    seriesNumber: null,
    description: null,
    tags: [],
    custom: [],
};

/** Whether the file has a value in the field. */
export function hasDefaultField(
    metadata: FileMetadata,
    key: DefaultMetadataFieldKey,
): boolean {
    const value = metadata[key];

    return typeof value === 'object' && value !== null
        ? value.length > 0
        : value !== null;
}

/** The metadata as if the file had no value in the given fields. */
export function withoutDefaultFields(
    metadata: FileMetadata,
    keys: readonly DefaultMetadataFieldKey[],
): FileMetadata {
    return {
        ...metadata,
        ...Object.fromEntries(
            keys.map((key) => [key, EMPTY_FILE_METADATA[key]]),
        ),
    };
}
