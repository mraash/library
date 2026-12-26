import type {
    MetadataField,
    PinnedFieldKey,
    PinnedFields,
} from '@coorpus/rest-contract';
import {
    useMutation,
    type UseMutationResult,
    useQuery,
    useQueryClient,
    type UseQueryResult,
} from '@tanstack/react-query';

import { sessionStore } from '../auth/session.store';
import { localizeFieldName } from './field-names';
import {
    fetchPinnedFields,
    listMetadataFields,
    savePinnedFields,
} from './metadata.api';
import { togglePinnedKey } from './pinned-fields';

/** Every query whose data depends on the metadata fields starts with this. */
export const METADATA_FIELDS_QUERY_KEY = ['metadata-fields'] as const;

export const PINNED_FIELDS_QUERY_KEY = ['pinned-fields'] as const;

/**
 * The user's fields, default then custom, as the API orders them; the
 * default ones named in the active language.
 */
export function useMetadataFields(): UseQueryResult<readonly MetadataField[]> {
    return useQuery({
        queryKey: METADATA_FIELDS_QUERY_KEY,
        queryFn: async () =>
            (
                await sessionStore.authorizedRequest((accessToken) =>
                    listMetadataFields(accessToken),
                )
            ).items,
        select: (items) => items.map(localizeFieldName),
    });
}

/** The keys of the pinned fields, in display order. */
export function usePinnedFieldKeys(): UseQueryResult<
    readonly PinnedFieldKey[]
> {
    return useQuery({
        queryKey: PINNED_FIELDS_QUERY_KEY,
        queryFn: () =>
            sessionStore.authorizedRequest((accessToken) =>
                fetchPinnedFields(accessToken),
            ),
        select: (pinned) => pinned.keys,
    });
}

/**
 * Pins the field, after the others, or unpins it. The change shows at once;
 * quick changes are saved one after another, so the last one wins.
 */
export function useTogglePinnedField(): UseMutationResult<
    PinnedFields,
    Error,
    PinnedFieldKey
> {
    const queryClient = useQueryClient();

    return useMutation({
        mutationKey: PINNED_FIELDS_QUERY_KEY,
        scope: { id: 'pinned-fields' },
        onMutate: async (key) => {
            await queryClient.cancelQueries({
                queryKey: PINNED_FIELDS_QUERY_KEY,
            });
            queryClient.setQueryData<PinnedFields>(
                PINNED_FIELDS_QUERY_KEY,
                (pinned) =>
                    pinned && { keys: togglePinnedKey(pinned.keys, key) },
            );
        },
        mutationFn: () => {
            const pinned = queryClient.getQueryData<PinnedFields>(
                PINNED_FIELDS_QUERY_KEY,
            );

            if (pinned === undefined) {
                throw new Error('The pinned fields are not loaded');
            }

            return sessionStore.authorizedRequest((accessToken) =>
                savePinnedFields(pinned, accessToken),
            );
        },
        onSettled: async () => {
            // A change still waiting would be undone on screen by a refresh.
            if (
                queryClient.isMutating({
                    mutationKey: PINNED_FIELDS_QUERY_KEY,
                }) === 1
            ) {
                await queryClient.invalidateQueries({
                    queryKey: PINNED_FIELDS_QUERY_KEY,
                });
            }
        },
    });
}
