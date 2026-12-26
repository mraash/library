import {
    isOrganizationFieldKey,
    type MetadataField,
    type OrganizationFieldKey,
    type PinnedFieldKey,
} from '@coorpus/rest-contract';

import { organizationFieldName } from './field-names';

/** Where the values of an organization field are managed. */
export const ORGANIZATION_FIELD_PAGES = {
    category: '/categories',
    status: '/statuses',
} as const satisfies Readonly<Record<OrganizationFieldKey, string>>;

/** A field that can be pinned, named in the active language. */
export interface PinnableField {
    readonly key: PinnedFieldKey;
    readonly name: string;
}

/**
 * Every field that can be pinned, in the order of the field list. Long text
 * has no distinct values to browse, so there is nothing to pin. A disabled
 * or blocked field is left out; if it was pinned, it is again once active.
 */
export function pinnableFields(
    metadataFields: readonly MetadataField[],
): readonly PinnableField[] {
    const fields = metadataFields.filter(
        (field) => field.state === 'active' && field.type !== 'longText',
    );

    return [
        ...fields.filter((field) => !field.isCustom && field.isGlobal),
        { key: 'category', name: organizationFieldName('category') },
        { key: 'status', name: organizationFieldName('status') },
        ...fields.filter((field) => field.isCustom && field.isGlobal),
        ...fields.filter((field) => !field.isGlobal),
    ];
}

/** The pinned fields in their order; a key with no field is left out. */
export function pinnedFields(
    keys: readonly PinnedFieldKey[],
    fields: readonly PinnableField[],
): readonly PinnableField[] {
    return keys.flatMap(
        (key) => fields.find((field) => field.key === key) ?? [],
    );
}

export function togglePinnedKey(
    keys: readonly PinnedFieldKey[],
    key: PinnedFieldKey,
): PinnedFieldKey[] {
    return keys.includes(key)
        ? keys.filter((pinned) => pinned !== key)
        : [...keys, key];
}

/** Whether the address is the field's own page. */
export function isFieldPage(pathname: string, key: PinnedFieldKey): boolean {
    if (isOrganizationFieldKey(key)) {
        return pathname === ORGANIZATION_FIELD_PAGES[key];
    }

    // The router writes the colon of a custom key encoded.
    return [key, encodeURIComponent(key)].some(
        (segment) => pathname === `/fields/${segment}`,
    );
}
