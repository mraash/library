import type { Ebook } from '@coorpus/rest-contract';
import { useQuery, type UseQueryResult } from '@tanstack/react-query';

import { ApiError } from '../../lib/api';
import { sessionStore } from '../auth/session.store';
import { getEbookBySlug } from './ebook.api';

const NOT_FOUND = 404;
const MAX_RETRIES = 3;

/** Every e-book the catalog's search and filters match, by their params. */
export const ALL_EBOOKS_QUERY_KEY = ['ebooks', 'all'] as const;

/** Under ['ebooks'], so refreshing the e-books refreshes this one too. */
export function ebookBySlugQueryKey(
    slug: string,
): readonly ['ebooks', 'by-slug', string] {
    return ['ebooks', 'by-slug', slug];
}

/**
 * The e-book a book page shows, found by the slug in its address. A slug
 * no e-book has, such as the one a renamed e-book had, is not asked again.
 */
export function useEbookBySlug(slug: string): UseQueryResult<Ebook> {
    return useQuery({
        queryKey: ebookBySlugQueryKey(slug),
        queryFn: () =>
            sessionStore.authorizedRequest((accessToken) =>
                getEbookBySlug(slug, accessToken),
            ),
        retry: (failureCount, error) =>
            !(error instanceof ApiError && error.status === NOT_FOUND) &&
            failureCount < MAX_RETRIES,
    });
}
