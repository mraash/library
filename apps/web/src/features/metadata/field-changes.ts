import type {
    MetadataField,
    UpdateMetadataFieldRequest,
} from '@coorpus/rest-contract';
import { t } from '@lingui/core/macro';

/**
 * What takes a field out of use and deletes all its values. Removing deletes
 * a custom field and disables a default one.
 */
export type FieldRemoval = 'remove' | 'block';

/** What can be done to a field, or to several at once, without a form. */
export type FieldChange =
    FieldRemoval | 'activate' | 'makeGlobal' | 'makeLocal';

/** What removing does to the given fields. */
export type RemovalKind = 'delete' | 'disable' | 'deleteAndDisable';

const CHANGE_REQUESTS: Readonly<
    Record<Exclude<FieldChange, 'remove'>, UpdateMetadataFieldRequest>
> = {
    block: { state: 'blocked' },
    activate: { state: 'active' },
    makeGlobal: { isGlobal: true },
    makeLocal: { isGlobal: false },
};

/** Whether the field can be changed so; the title is always active. */
export function canChangeField(
    field: MetadataField,
    change: FieldChange,
): boolean {
    switch (change) {
        case 'remove':
        case 'block':
            return field.state === 'active' && field.key !== 'title';
        case 'activate':
            return field.state !== 'active';
        case 'makeGlobal':
        case 'makeLocal':
            return field.state === 'active';
    }
}

/** The update that makes the change; null when the field is to be deleted. */
export function changeRequest(
    field: MetadataField,
    change: FieldChange,
): UpdateMetadataFieldRequest | null {
    if (change === 'remove') {
        return field.isCustom ? null : { state: 'disabled' };
    }

    return CHANGE_REQUESTS[change];
}

export function removalKind(fields: readonly MetadataField[]): RemovalKind {
    if (fields.every((field) => field.isCustom)) {
        return 'delete';
    }

    return fields.some((field) => field.isCustom)
        ? 'deleteAndDisable'
        : 'disable';
}

/** The removal as a button names it. */
export function removalLabel(
    fields: readonly MetadataField[],
    removal: FieldRemoval,
): string {
    if (removal === 'block') {
        return t({ id: 'field.block', message: 'Block' });
    }

    switch (removalKind(fields)) {
        case 'delete':
            return t({ id: 'common.delete', message: 'Delete' });
        case 'disable':
            return t({ id: 'field.disable', message: 'Disable' });
        case 'deleteAndDisable':
            return t({
                id: 'fields.deleteAndDisable',
                message: 'Delete and disable',
            });
    }
}

/** Making the fields active again, as a button names it. */
export function activationLabel(fields: readonly MetadataField[]): string {
    return fields.length > 0 &&
        fields.every((field) => field.state === 'blocked')
        ? t({ id: 'field.unblock', message: 'Unblock' })
        : t({ id: 'field.enable', message: 'Enable' });
}
