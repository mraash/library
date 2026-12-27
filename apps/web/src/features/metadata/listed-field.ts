import type {
    MetadataField,
    OrganizationFieldKey,
} from '@coorpus/rest-contract';

/**
 * The category or status, listed beside the metadata fields although it is
 * not part of the metadata.
 */
export interface ListedOrganizationField extends Pick<
    MetadataField,
    'name' | 'type' | 'ebookCount'
> {
    readonly key: OrganizationFieldKey;
    readonly isCustom: false;
}

/** A field as the field list shows it. */
export type ListedField = MetadataField | ListedOrganizationField;

/** Tells a metadata field from the category and status, managed elsewhere. */
export function isMetadataField(field: ListedField): field is MetadataField {
    return 'state' in field;
}
