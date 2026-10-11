import {
    type DefaultMetadataFieldKey,
    defaultMetadataFieldKeySchema,
    type MetadataField,
    type OrganizationFieldKey,
} from '@coorpus/rest-contract';
import { i18n, type MessageDescriptor } from '@lingui/core';
import { msg } from '@lingui/core/macro';

/**
 * The API names the fields it defines in English; the client shows them in
 * the active language by key. Custom fields keep the names users gave them.
 */
const DEFAULT_FIELD_NAMES: Readonly<
    Record<DefaultMetadataFieldKey, MessageDescriptor>
> = {
    title: msg({ id: 'field.title', message: 'Title' }),
    authors: msg({ id: 'field.authors', message: 'Authors' }),
    language: msg({ id: 'common.language', message: 'Language' }),
    publisher: msg({ id: 'field.publisher', message: 'Publisher' }),
    year: msg({ id: 'field.year', message: 'Year' }),
    isbn: msg({ id: 'field.isbn', message: 'ISBN' }),
    series: msg({ id: 'field.series', message: 'Series' }),
    seriesNumber: msg({ id: 'field.seriesNumber', message: 'Series number' }),
    description: msg({ id: 'field.description', message: 'Description' }),
    tags: msg({ id: 'field.tags', message: 'Tags' }),
};

const ORGANIZATION_FIELD_NAMES: Readonly<
    Record<OrganizationFieldKey, MessageDescriptor>
> = {
    category: msg({ id: 'field.category', message: 'Category' }),
    status: msg({ id: 'field.status', message: 'Status' }),
};

export function defaultFieldName(key: DefaultMetadataFieldKey): string {
    return i18n._(DEFAULT_FIELD_NAMES[key]);
}

export function organizationFieldName(key: OrganizationFieldKey): string {
    return i18n._(ORGANIZATION_FIELD_NAMES[key]);
}

/** A field as the API sent it, named in the active language if it is default. */
export function localizeFieldName(field: MetadataField): MetadataField {
    if (field.isCustom) {
        return field;
    }

    const key = defaultMetadataFieldKeySchema.safeParse(field.key);

    return key.success ? { ...field, name: defaultFieldName(key.data) } : field;
}
