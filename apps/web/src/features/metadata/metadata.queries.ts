import type { MetadataField } from '@coorpus/rest-contract';
import { useQuery, type UseQueryResult } from '@tanstack/react-query';

import { sessionStore } from '../auth/session.store';
import { localizeFieldName } from './field-names';
import { listMetadataFields } from './metadata.api';

/** Every query whose data depends on the metadata fields starts with this. */
export const METADATA_FIELDS_QUERY_KEY = ['metadata-fields'] as const;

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
