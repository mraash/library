import type { OrganizationFieldKey } from '@coorpus/rest-contract';

import { organizationFieldName } from '../metadata/field-names';
import type { FieldShape } from '../metadata/field-values';
import { categoryPath, flattenTree } from './category-tree';
import { useCategories, useStatuses } from './organization.queries';

/**
 * Category or status as the catalog filters, sorts and edits it in bulk:
 * a select over ids, each option read by name.
 */
export interface OrganizationField extends FieldShape {
    readonly key: OrganizationFieldKey;
    readonly name: string;
    readonly type: 'select';
    readonly optionLabels: ReadonlyMap<string, string>;
}

/** The category (options in tree order, read as paths), then the status. */
export function useOrganizationFields(): readonly OrganizationField[] {
    const categories = useCategories().data ?? [];
    const statuses = useStatuses().data?.items ?? [];
    const categoryIds = flattenTree(categories).map((node) => node.category.id);

    return [
        {
            key: 'category',
            name: organizationFieldName('category'),
            type: 'select',
            options: categoryIds,
            optionLabels: new Map(
                categoryIds.map((id) => [
                    id,
                    categoryPath(id, categories) ?? id,
                ]),
            ),
        },
        {
            key: 'status',
            name: organizationFieldName('status'),
            type: 'select',
            options: statuses.map((status) => status.id),
            optionLabels: new Map(
                statuses.map((status) => [status.id, status.name]),
            ),
        },
    ];
}

/** How category and status ids read: a category as its path. */
export interface OrganizationLabels {
    readonly category: ReadonlyMap<string, string>;
    readonly status: ReadonlyMap<string, string>;
}

export function useOrganizationLabels(): OrganizationLabels {
    const fields = useOrganizationFields();
    const labelsOf = (key: OrganizationFieldKey): ReadonlyMap<string, string> =>
        fields.find((field) => field.key === key)?.optionLabels ?? new Map();

    return { category: labelsOf('category'), status: labelsOf('status') };
}
