import type { MetadataField as StoredMetadataField } from '@coorpus/prisma-client';
import {
    authorsSchema,
    customFieldIdOf,
    defaultMetadataField,
    type DefaultMetadataFieldKey,
    defaultMetadataFieldKeySchema,
    descriptionSchema,
    ebookTitleSchema,
    isbnInputSchema,
    languageSchema,
    type MetadataFieldKey,
    type MetadataFieldType,
    publisherSchema,
    seriesNumberSchema,
    seriesSchema,
    tagsSchema,
    yearSchema,
} from '@coorpus/rest-contract';
import { BadRequestException } from '@nestjs/common';
import type { z } from 'zod';

import { toWireFieldType } from './custom-field-values';

/** A default field: a column of the ebooks table. */
export interface DefaultFieldRef {
    readonly kind: 'default';
    readonly key: DefaultMetadataFieldKey;
    readonly name: string;
    readonly type: MetadataFieldType;
    /** The column name in the ebooks table. */
    readonly column: string;
}

/** A custom field: rows of the ebook_field_values table. */
export interface CustomFieldRef {
    readonly kind: 'custom';
    readonly field: StoredMetadataField;
    readonly name: string;
    readonly type: MetadataFieldType;
}

export type FieldRef = DefaultFieldRef | CustomFieldRef;

/** The custom fields of one user, by id. */
export type CustomFieldMap = ReadonlyMap<string, StoredMetadataField>;

const DEFAULT_FIELD_COLUMNS: Readonly<Record<DefaultMetadataFieldKey, string>> =
    {
        title: 'title',
        authors: 'authors',
        language: 'language',
        publisher: 'publisher',
        year: 'year',
        isbn: 'isbn',
        series: 'series',
        seriesNumber: 'series_number',
        description: 'description',
        tags: 'tags',
    };

/** What a default field accepts; the same schemas the update request uses. */
export const DEFAULT_FIELD_VALUE_SCHEMAS: Readonly<
    Record<DefaultMetadataFieldKey, z.ZodType>
> = {
    title: ebookTitleSchema,
    authors: authorsSchema,
    language: languageSchema,
    publisher: publisherSchema,
    year: yearSchema,
    isbn: isbnInputSchema,
    series: seriesSchema,
    seriesNumber: seriesNumberSchema,
    description: descriptionSchema,
    tags: tagsSchema,
};

export function defaultFieldRef(key: DefaultMetadataFieldKey): DefaultFieldRef {
    const field = defaultMetadataField(key);

    return {
        kind: 'default',
        key,
        name: field.name,
        type: field.type,
        column: DEFAULT_FIELD_COLUMNS[key],
    };
}

export function customFieldRef(field: StoredMetadataField): CustomFieldRef {
    return {
        kind: 'custom',
        field,
        name: field.name,
        type: toWireFieldType(field.type),
    };
}

/** Resolves a field key; a custom one must be among the user's fields. */
export function resolveFieldRef(
    key: MetadataFieldKey,
    customFields: CustomFieldMap,
): FieldRef {
    const customId = customFieldIdOf(key);

    if (customId === null) {
        return defaultFieldRef(defaultMetadataFieldKeySchema.parse(key));
    }

    const field = customFields.get(customId);

    if (field === undefined) {
        throw new BadRequestException(`Unknown metadata field: ${key}`);
    }

    return customFieldRef(field);
}
