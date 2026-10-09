import { z } from 'zod';

/**
 * The organization fields of an e-book. They filter, sort and change in bulk
 * beside the metadata, each like a select field whose value is an id, but
 * they are never written into the file.
 */
export const organizationFieldKeySchema = z.enum(['category', 'status']);

export type OrganizationFieldKey = z.infer<typeof organizationFieldKeySchema>;

export const ORGANIZATION_FIELD_NAMES: Readonly<
    Record<OrganizationFieldKey, string>
> = {
    category: 'Category',
    status: 'Status',
};

export function isOrganizationFieldKey(
    key: string,
): key is OrganizationFieldKey {
    return organizationFieldKeySchema.safeParse(key).success;
}
