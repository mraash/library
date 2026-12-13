/**
 * What reading an e-book file's cover found: the image, no cover image (none
 * named, the named one missing, or not a raster image), or a file that could
 * not be parsed at all.
 */
export type CoverReading =
    | { readonly kind: 'found'; readonly cover: CoverImage }
    | { readonly kind: 'none' }
    | { readonly kind: 'unparsable' };

/** A raster image type a cover may have; anything else is not kept. */
export interface CoverImageType {
    readonly mediaType: string;
    readonly extension: string;
}

/** A cover image taken out of an e-book file, its type known from its bytes. */
export interface CoverImage {
    readonly data: Buffer;
    readonly type: CoverImageType;
}

export const JPEG_IMAGE: CoverImageType = {
    mediaType: 'image/jpeg',
    extension: '.jpg',
};
export const PNG_IMAGE: CoverImageType = {
    mediaType: 'image/png',
    extension: '.png',
};

/**
 * The types a new cover may have: every supported format can hold them, and
 * a PDF page can be drawn from them.
 */
export const WRITABLE_COVER_TYPES: readonly CoverImageType[] = [
    JPEG_IMAGE,
    PNG_IMAGE,
];

interface Signature {
    readonly type: CoverImageType;
    readonly matches: (data: Buffer) => boolean;
}

const JPEG_MAGIC = Buffer.from([0xff, 0xd8, 0xff]);
const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const GIF87_MAGIC = Buffer.from('GIF87a', 'latin1');
const GIF89_MAGIC = Buffer.from('GIF89a', 'latin1');
const RIFF_MAGIC = Buffer.from('RIFF', 'latin1');
const WEBP_MAGIC = Buffer.from('WEBP', 'latin1');
/** Where a WebP file names its format, after the RIFF header and size. */
const WEBP_MAGIC_OFFSET = 8;

/**
 * Types are told by the file's leading bytes, never by what the e-book
 * declares: a declared type can be wrong, and only raster images are served.
 */
const SIGNATURES: readonly Signature[] = [
    {
        type: JPEG_IMAGE,
        matches: (data) => startsWith(data, JPEG_MAGIC, 0),
    },
    {
        type: PNG_IMAGE,
        matches: (data) => startsWith(data, PNG_MAGIC, 0),
    },
    {
        type: { mediaType: 'image/gif', extension: '.gif' },
        matches: (data) =>
            startsWith(data, GIF87_MAGIC, 0) ||
            startsWith(data, GIF89_MAGIC, 0),
    },
    {
        type: { mediaType: 'image/webp', extension: '.webp' },
        matches: (data) =>
            startsWith(data, RIFF_MAGIC, 0) &&
            startsWith(data, WEBP_MAGIC, WEBP_MAGIC_OFFSET),
    },
];

/** The image's type, or null when it is not a raster type a cover may have. */
export function detectCoverImageType(data: Buffer): CoverImageType | null {
    return (
        SIGNATURES.find((signature) => signature.matches(data))?.type ?? null
    );
}

function startsWith(data: Buffer, magic: Buffer, offset: number): boolean {
    return (
        data.length >= offset + magic.length &&
        data.subarray(offset, offset + magic.length).equals(magic)
    );
}
