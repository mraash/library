import type { Category, Ebook } from '@coorpus/rest-contract';
import { type QueryClient, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { toFormError } from '../../lib/forms';
import { sessionStore } from '../auth/session.store';
import { updateCategory } from '../organization/organization.api';
import {
    CATEGORIES_QUERY_KEY,
    invalidateOrganization,
} from '../organization/organization.queries';
import { updateEbook } from './ebook.api';
import { ALL_EBOOKS_QUERY_KEY } from './ebook.queries';
import {
    destinationOf,
    type TreeDragItem,
    type TreeDropTarget,
} from './ebook-tree-drop';

export interface TreeMoves {
    /** Why the last move failed; null when it did not. */
    readonly error: string | null;
    readonly move: (
        item: TreeDragItem,
        target: TreeDropTarget,
    ) => Promise<void>;
}

/**
 * Moves e-books and categories dropped in the tree view. A move shows at
 * once and is undone when the API refuses it; either way the e-books and
 * categories are then read again.
 */
export function useTreeMoves(): TreeMoves {
    const queryClient = useQueryClient();
    const [error, setError] = useState<string | null>(null);

    const move = async (
        item: TreeDragItem,
        target: TreeDropTarget,
    ): Promise<void> => {
        const destination = destinationOf(target);

        setError(null);

        try {
            if (item.kind === 'ebook') {
                await moveEbook(queryClient, item.ebook.id, destination);
            } else {
                await moveCategory(queryClient, item.category.id, destination);
            }
        } catch (caught: unknown) {
            setError(toFormError(caught).message);
        } finally {
            // Also how many e-books each category holds.
            await invalidateOrganization(queryClient);
        }
    };

    return { error, move };
}

async function moveEbook(
    queryClient: QueryClient,
    id: string,
    categoryId: string | null,
): Promise<void> {
    await optimistically(
        queryClient,
        ALL_EBOOKS_QUERY_KEY,
        (ebooks: readonly Ebook[]) =>
            ebooks.map((ebook) =>
                ebook.id === id ? { ...ebook, categoryId } : ebook,
            ),
        () =>
            sessionStore.authorizedRequest((accessToken) =>
                updateEbook(id, { categoryId }, accessToken),
            ),
    );
}

async function moveCategory(
    queryClient: QueryClient,
    id: string,
    parentId: string | null,
): Promise<void> {
    // Siblings stay in name order: the list is in name order as a whole.
    await optimistically(
        queryClient,
        CATEGORIES_QUERY_KEY,
        (categories: readonly Category[]) =>
            categories.map((category) =>
                category.id === id ? { ...category, parentId } : category,
            ),
        () =>
            sessionStore.authorizedRequest((accessToken) =>
                updateCategory(id, { parentId }, accessToken),
            ),
    );
}

/**
 * Applies the change to every cached query under the key, sends the
 * request, and puts the cached data back if the request fails.
 */
async function optimistically<TData>(
    queryClient: QueryClient,
    queryKey: readonly unknown[],
    change: (data: TData) => TData,
    send: () => Promise<unknown>,
): Promise<void> {
    // A refetch landing now would overwrite the change with old data.
    await queryClient.cancelQueries({ queryKey });

    const previous = queryClient.getQueriesData<TData>({ queryKey });

    queryClient.setQueriesData<TData>({ queryKey }, (data) =>
        data === undefined ? undefined : change(data),
    );

    try {
        await send();
    } catch (caught: unknown) {
        for (const [key, data] of previous) {
            queryClient.setQueryData(key, data);
        }

        throw caught;
    }
}
