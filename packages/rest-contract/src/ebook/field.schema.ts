import { z } from 'zod';

import { metadataFieldKeySchema } from '../metadata/field.schema.js';
import { organizationFieldKeySchema } from '../organization/organization-field.schema.js';

/** The formats E-02 accepts; the wire form is lowercase. */
export const ebookFormatSchema = z.enum(['pdf', 'epub', 'fb2']);

/** The longest file name most file systems accept. */
export const EBOOK_FILENAME_MAX_LENGTH = 255;

/** Path separators and control characters have no place in a file name. */
const FILENAME_FORBIDDEN_CHARACTERS = /[/\\\p{Cc}]/u;

export const FILENAME_CHARACTERS_MESSAGE =
    'A file name cannot contain slashes or control characters';

/** What the API answers when an uploaded PDF is encrypted. */
export const ENCRYPTED_PDF_MESSAGE = 'Encrypted PDF files are not supported';

/** What the API answers when an uploaded PDF carries a digital signature. */
export const SIGNED_PDF_MESSAGE =
    'Digitally signed PDF files are not supported';

function hasNoForbiddenCharacters(name: string): boolean {
    return !FILENAME_FORBIDDEN_CHARACTERS.test(name);
}

/**
 * A file name with its extension. The API also checks that the extension
 * matches the e-book's format and that a name comes before it.
 */
export const ebookFilenameSchema = z
    .string()
    .trim()
    .min(1)
    .max(EBOOK_FILENAME_MAX_LENGTH)
    .refine(hasNoForbiddenCharacters, {
        message: FILENAME_CHARACTERS_MESSAGE,
    });

/**
 * A file name without its extension, as an input holds it: with the
 * extension added it must still be a valid file name.
 */
export function ebookFilenameStemSchema(
    extension: string,
): z.ZodType<string, string> {
    return z
        .string()
        .trim()
        .min(1)
        .max(EBOOK_FILENAME_MAX_LENGTH - extension.length)
        .refine(hasNoForbiddenCharacters, {
            message: FILENAME_CHARACTERS_MESSAGE,
        });
}

export const EBOOK_SLUG_MAX_LENGTH = 200;

/**
 * The e-book's address in the client: lowercase ASCII letters and digits in
 * words joined by single hyphens.
 */
export const ebookSlugSchema = z
    .string()
    .max(EBOOK_SLUG_MAX_LENGTH)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);

/** Fields of the e-book's file, sortable beside the metadata. */
export const ebookFileSortFieldSchema = z.enum(['createdAt', 'fileSizeBytes']);

/** A category sorts by its path from the top, a status by its position. */
export const ebookSortFieldSchema = z.union([
    metadataFieldKeySchema,
    organizationFieldKeySchema,
    ebookFileSortFieldSchema,
]);

export type EbookSortField = z.infer<typeof ebookSortFieldSchema>;

export const sortDirectionSchema = z.enum(['asc', 'desc']);

export type SortDirection = z.infer<typeof sortDirectionSchema>;
