import type {
    MetadataField,
    OrganizationFieldKey,
} from '@coorpus/rest-contract';

/**
 * A field as the field list shows it: a metadata field, or the category or
 * status, which are listed beside the metadata but are not part of it.
 */
export interface ListedField extends Pick<
    MetadataField,
    'name' | 'type' | 'ebookCount'
> {
    readonly key: MetadataField['key'] | OrganizationFieldKey;
}
