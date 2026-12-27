import type { MetadataField } from '@coorpus/rest-contract';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { toFormError } from '../../lib/forms';
import { sessionStore } from '../auth/session.store';
import { changeRequest, type FieldChange } from './field-changes';
import { deleteMetadataField, updateMetadataField } from './metadata.api';
import {
    METADATA_FIELDS_QUERY_KEY,
    PINNED_FIELDS_QUERY_KEY,
} from './metadata.queries';

interface FieldChanges {
    readonly saving: boolean;
    /** Calls back once all the fields are changed, before they are reloaded. */
    readonly apply: (
        fields: readonly MetadataField[],
        change: FieldChange,
        onChanged?: () => void | Promise<void>,
    ) => Promise<void>;
}

/**
 * Changes fields, and reloads what depends on them. The error handler is called
 * with what went wrong, and with null as a change starts.
 */
export function useFieldChanges(
    onError: (message: string | null) => void,
): FieldChanges {
    const queryClient = useQueryClient();
    const [saving, setSaving] = useState(false);

    const refresh = async (): Promise<void> => {
        await Promise.all([
            queryClient.invalidateQueries({
                queryKey: METADATA_FIELDS_QUERY_KEY,
            }),
            queryClient.invalidateQueries({
                queryKey: PINNED_FIELDS_QUERY_KEY,
            }),
            queryClient.invalidateQueries({ queryKey: ['ebooks'] }),
        ]);
    };

    const apply: FieldChanges['apply'] = async (fields, change, onChanged) => {
        onError(null);
        setSaving(true);

        try {
            // One at a time, as each may rewrite the files of the same books.
            for (const field of fields) {
                await changeField(field, change);
            }

            await onChanged?.();
        } catch (caught: unknown) {
            onError(toFormError(caught).message);
        } finally {
            // Some of the fields may be changed even when one failed.
            await refresh();
            setSaving(false);
        }
    };

    return { saving, apply };
}

async function changeField(
    field: MetadataField,
    change: FieldChange,
): Promise<void> {
    const request = changeRequest(field, change);

    await sessionStore.authorizedRequest(async (accessToken) => {
        if (request === null) {
            await deleteMetadataField(field.key, accessToken);
        } else {
            await updateMetadataField(field.key, request, accessToken);
        }
    });
}
