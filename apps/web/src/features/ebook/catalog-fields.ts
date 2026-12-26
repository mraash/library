import { useMetadataFields } from '../metadata/metadata.queries';
import { useOrganizationFields } from '../organization/organization-fields';
import type { CatalogField } from './catalog';

/**
 * The active metadata fields, default then custom, then category and status.
 */
export function useCatalogFields(): readonly CatalogField[] {
    const metadataFields = useMetadataFields().data ?? [];
    const organizationFields = useOrganizationFields();

    return [
        ...metadataFields.filter((field) => field.state === 'active'),
        ...organizationFields,
    ];
}
