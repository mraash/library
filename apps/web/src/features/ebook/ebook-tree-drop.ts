import type { Category, Ebook } from '@coorpus/rest-contract';

/** What can be dragged in the tree view. */
export type TreeDragItem =
    /** One e-book, or every selected one; never empty. */
    | { readonly kind: 'ebooks'; readonly ebooks: readonly Ebook[] }
    | { readonly kind: 'category'; readonly category: Category };

/** Where it can be dropped. */
export type TreeDropTarget =
    | { readonly kind: 'category'; readonly categoryId: string }
    /** The e-books in no category. */
    | { readonly kind: 'uncategorized' }
    /** The top level of the category tree. */
    | { readonly kind: 'topLevel' };

const EBOOK_ID_PREFIX = 'ebook:';
const CATEGORY_ID_PREFIX = 'category:';
const UNCATEGORIZED_TARGET_ID = 'uncategorized';
const TOP_LEVEL_TARGET_ID = 'top-level';

/** The id an e-book's row is dragged under. */
export function ebookDragId(ebookId: string): string {
    return `${EBOOK_ID_PREFIX}${ebookId}`;
}

/** The id a category's header is dragged under. */
export function categoryDragId(categoryId: string): string {
    return `${CATEGORY_ID_PREFIX}${categoryId}`;
}

/** The id a target is dropped on under. */
export function dropTargetId(target: TreeDropTarget): string {
    switch (target.kind) {
        case 'category':
            return `${CATEGORY_ID_PREFIX}${target.categoryId}`;
        case 'uncategorized':
            return UNCATEGORIZED_TARGET_ID;
        case 'topLevel':
            return TOP_LEVEL_TARGET_ID;
    }
}

/**
 * The item dragged under the id; null when it is no longer there. A
 * selected e-book takes every other selected one in the tree with it; an
 * e-book that is not selected goes alone.
 */
export function dragItemOf(
    id: string,
    ebooks: readonly Ebook[],
    selected: ReadonlySet<string>,
    categories: readonly Category[],
): TreeDragItem | null {
    if (id.startsWith(EBOOK_ID_PREFIX)) {
        const ebookId = id.slice(EBOOK_ID_PREFIX.length);
        const ebook = ebooks.find((candidate) => candidate.id === ebookId);

        if (ebook === undefined) {
            return null;
        }

        return {
            kind: 'ebooks',
            ebooks: selected.has(ebookId)
                ? ebooks.filter((candidate) => selected.has(candidate.id))
                : [ebook],
        };
    }

    if (id.startsWith(CATEGORY_ID_PREFIX)) {
        const categoryId = id.slice(CATEGORY_ID_PREFIX.length);
        const category = categories.find(
            (candidate) => candidate.id === categoryId,
        );

        return category === undefined ? null : { kind: 'category', category };
    }

    return null;
}

/** The target dropped on under the id; null for an id of no target. */
export function dropTargetOf(id: string): TreeDropTarget | null {
    if (id === UNCATEGORIZED_TARGET_ID) {
        return { kind: 'uncategorized' };
    }

    if (id === TOP_LEVEL_TARGET_ID) {
        return { kind: 'topLevel' };
    }

    if (id.startsWith(CATEGORY_ID_PREFIX)) {
        return {
            kind: 'category',
            categoryId: id.slice(CATEGORY_ID_PREFIX.length),
        };
    }

    return null;
}

/**
 * The category the target puts an item in: the category itself, or none
 * for the e-books in no category and for the top level.
 */
export function destinationOf(target: TreeDropTarget): string | null {
    return target.kind === 'category' ? target.categoryId : null;
}

/**
 * Whether dropping the item on the target changes something the API
 * accepts. E-books go to another category or to none, as long as one of
 * them is not there yet; a category goes under another category or to the
 * top level, never under itself or one of its sub-categories, nor beside
 * a sibling of the same name.
 */
export function canDrop(
    item: TreeDragItem,
    target: TreeDropTarget,
    categories: readonly Category[],
): boolean {
    if (item.kind === 'ebooks') {
        if (target.kind === 'topLevel') {
            return false;
        }

        const destination = destinationOf(target);

        return item.ebooks.some(
            (ebook) => currentCategoryOf(ebook, categories) !== destination,
        );
    }

    if (target.kind === 'uncategorized') {
        return false;
    }

    const parentId = destinationOf(target);
    const { category } = item;

    return (
        parentId !== category.parentId &&
        (parentId === null || !isWithin(parentId, category.id, categories)) &&
        !hasChildNamed(parentId, category, categories)
    );
}

/** The e-book's category; one deleted since counts as none, as in the tree. */
function currentCategoryOf(
    ebook: Ebook,
    categories: readonly Category[],
): string | null {
    return categories.some((category) => category.id === ebook.categoryId)
        ? ebook.categoryId
        : null;
}

/** Whether the category is the ancestor or one of its sub-categories. */
function isWithin(
    categoryId: string,
    ancestorId: string,
    categories: readonly Category[],
): boolean {
    const parentOf = new Map(
        categories.map((category) => [category.id, category.parentId]),
    );
    const seen = new Set<string>();
    let current: string | null = categoryId;

    // The seen set guards against a cycle in data read mid-change.
    while (current !== null && !seen.has(current)) {
        if (current === ancestorId) {
            return true;
        }

        seen.add(current);
        current = parentOf.get(current) ?? null;
    }

    return false;
}

/** Sibling names are unique ignoring case, as the API requires. */
function hasChildNamed(
    parentId: string | null,
    moved: Category,
    categories: readonly Category[],
): boolean {
    const name = moved.name.toLowerCase();

    return categories.some(
        (category) =>
            category.parentId === parentId &&
            category.id !== moved.id &&
            category.name.toLowerCase() === name,
    );
}
