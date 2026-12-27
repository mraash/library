import {
    type MetadataField,
    type ReplaceFieldValueRequest,
    VALUE_TAKEN_MESSAGE,
} from '@coorpus/rest-contract';
import { useQueryClient } from '@tanstack/react-query';

import { ApiError } from '../../lib/api';
import { sessionStore } from '../auth/session.store';
import { replaceFieldValue } from './metadata.api';
import { METADATA_FIELDS_QUERY_KEY } from './metadata.queries';

/** Taken: another value has the new name, and the request does not merge. */
export type ReplaceOutcome = 'replaced' | 'taken';

/** Replaces a value of the field, and reloads what depends on it. */
export function useReplaceValue(
    field: MetadataField,
): (request: ReplaceFieldValueRequest) => Promise<ReplaceOutcome> {
    const queryClient = useQueryClient();

    return async (request) => {
        try {
            await sessionStore.authorizedRequest((accessToken) =>
                replaceFieldValue(field.key, request, accessToken),
            );
        } catch (caught: unknown) {
            if (
                caught instanceof ApiError &&
                caught.message === VALUE_TAKEN_MESSAGE
            ) {
                return 'taken';
            }

            throw caught;
        }

        await Promise.all([
            queryClient.invalidateQueries({
                queryKey: METADATA_FIELDS_QUERY_KEY,
            }),
            queryClient.invalidateQueries({ queryKey: ['ebooks'] }),
        ]);

        return 'replaced';
    };
}
