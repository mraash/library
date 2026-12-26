import type { MetadataField as StoredMetadataField } from '@coorpus/prisma-client';

import { fromValueColumns, toFileText } from '../metadata/custom-field-values';
import type { FileMetadata } from '../metadata/file-metadata/file-metadata';
import type { EbookWithValues } from './ebook-response';

/**
 * The metadata to write into the e-book's file. Every custom field of the
 * user is listed, so a field without a value is removed from the file too.
 */
export function toFileMetadata(
    ebook: EbookWithValues,
    customFields: ReadonlyMap<string, StoredMetadataField>,
): FileMetadata {
    return {
        title: ebook.title,
        authors: ebook.authors,
        language: ebook.language,
        publisher: ebook.publisher,
        year: ebook.year,
        isbn: ebook.isbn,
        series: ebook.series,
        seriesNumber: ebook.seriesNumber,
        description: ebook.description,
        tags: ebook.tags,
        custom: [...customFields.values()].map((field) => {
            const row = ebook.fieldValues.find(
                (value) => value.fieldId === field.id,
            );

            return {
                name: field.name,
                value:
                    row === undefined
                        ? null
                        : toFileText(fromValueColumns(field.type, row)),
            };
        }),
    };
}
