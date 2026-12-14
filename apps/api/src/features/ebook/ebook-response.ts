import type { Prisma } from '@coorpus/prisma-client';
import type { Ebook as EbookResponse } from '@coorpus/rest-contract';

import { toWireFieldValue } from '../metadata/custom-field-values';
import { toWireFormat } from './ebook-format';

/** What every e-book query loads so the e-book can be returned whole. */
export const EBOOK_INCLUDE = {
    fieldValues: { include: { field: true } },
} as const satisfies Prisma.EbookInclude;

export type EbookWithValues = Prisma.EbookGetPayload<{
    include: typeof EBOOK_INCLUDE;
}>;

export function toEbookResponse(ebook: EbookWithValues): EbookResponse {
    return {
        id: ebook.id,
        slug: ebook.slug,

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
        customFields: [...ebook.fieldValues]
            .sort((left, right) =>
                left.field.name.localeCompare(right.field.name),
            )
            .map((row) => toWireFieldValue(row.field, row)),

        categoryId: ebook.categoryId,
        statusId: ebook.statusId,

        format: toWireFormat(ebook.format),
        filename: ebook.filename,
        fileSizeBytes: ebook.fileSizeBytes,
        hasCover: ebook.coverStorageKey !== null,
        coverPageAdded: ebook.coverPageAdded,

        createdAt: ebook.createdAt.toISOString(),
        updatedAt: ebook.updatedAt.toISOString(),
    };
}
