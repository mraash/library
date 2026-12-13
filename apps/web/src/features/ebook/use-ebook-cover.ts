import { type QueryClient, useQuery } from '@tanstack/react-query';

import { sessionStore } from '../auth/session.store';
import { getEbookCover } from './ebook.api';

/**
 * Covers live under a key of their own, not under ['ebooks'], so that
 * refreshing e-books after an edit does not download every cover again.
 */
const EBOOK_COVERS_QUERY_KEY = 'ebook-covers';

/**
 * The e-book's cover image, or null while it is not wanted, is loading or
 * could not be loaded. A cover changes only when the user changes it, which
 * refreshes it, so it is otherwise fetched only once.
 */
export function useEbookCover(ebookId: string, enabled: boolean): Blob | null {
    const query = useQuery({
        queryKey: [EBOOK_COVERS_QUERY_KEY, ebookId],
        queryFn: () =>
            sessionStore.authorizedRequest((accessToken) =>
                getEbookCover(ebookId, accessToken),
            ),
        enabled,
        staleTime: Infinity,
    });

    return query.data ?? null;
}

/** Fetches the e-book's cover again, after the user changed it. */
export async function refreshEbookCover(
    queryClient: QueryClient,
    ebookId: string,
): Promise<void> {
    await queryClient.invalidateQueries({
        queryKey: [EBOOK_COVERS_QUERY_KEY, ebookId],
    });
}
