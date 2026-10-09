import type { Category, StatusListResponse } from '@coorpus/rest-contract';
import {
    type QueryClient,
    useQuery,
    type UseQueryResult,
} from '@tanstack/react-query';

import { sessionStore } from '../auth/session.store';
import { listCategories, listStatuses } from './organization.api';

export const CATEGORIES_QUERY_KEY = ['categories'] as const;

export const STATUSES_QUERY_KEY = ['statuses'] as const;

/** Every category, siblings in name order; the tree is built from parentId. */
export function useCategories(): UseQueryResult<readonly Category[]> {
    return useQuery({
        queryKey: CATEGORIES_QUERY_KEY,
        queryFn: async () =>
            (
                await sessionStore.authorizedRequest((accessToken) =>
                    listCategories(accessToken),
                )
            ).items,
    });
}

/** The statuses in display order, and which one new e-books get. */
export function useStatuses(): UseQueryResult<StatusListResponse> {
    return useQuery({
        queryKey: STATUSES_QUERY_KEY,
        queryFn: () =>
            sessionStore.authorizedRequest((accessToken) =>
                listStatuses(accessToken),
            ),
    });
}

/**
 * Refreshes what an e-book's category or status changing affects: the
 * e-books themselves and the counts on categories and statuses.
 */
export async function invalidateOrganization(
    queryClient: QueryClient,
): Promise<void> {
    await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['ebooks'] }),
        queryClient.invalidateQueries({ queryKey: CATEGORIES_QUERY_KEY }),
        queryClient.invalidateQueries({ queryKey: STATUSES_QUERY_KEY }),
    ]);
}
