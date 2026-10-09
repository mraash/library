import type { Category } from '@coorpus/rest-contract';

/** Joins the names on a category's path for display. */
const PATH_SEPARATOR = ' / ';

/** A category placed in the tree. */
export interface CategoryNode {
    readonly category: Category;
    /** 0 for a top-level category. */
    readonly depth: number;
}

/**
 * The tree depth first: each category followed by its sub-categories,
 * siblings in the order they come in.
 */
export function flattenTree(categories: readonly Category[]): CategoryNode[] {
    const childrenOf = new Map<string | null, Category[]>();

    for (const category of categories) {
        const siblings = childrenOf.get(category.parentId) ?? [];

        siblings.push(category);
        childrenOf.set(category.parentId, siblings);
    }

    const nodes: CategoryNode[] = [];
    const visit = (parentId: string | null, depth: number): void => {
        for (const category of childrenOf.get(parentId) ?? []) {
            nodes.push({ category, depth });
            visit(category.id, depth + 1);
        }
    };

    visit(null, 0);

    return nodes;
}

/** The names from the top down to the category, e.g. "Science / Biology". */
export function categoryPath(
    id: string,
    categories: readonly Category[],
): string | null {
    const byId = new Map(categories.map((category) => [category.id, category]));
    const names: string[] = [];
    let current = byId.get(id);

    while (current !== undefined) {
        names.unshift(current.name);
        current =
            current.parentId === null ? undefined : byId.get(current.parentId);
    }

    return names.length === 0 ? null : names.join(PATH_SEPARATOR);
}

/** The category and every category below it. */
export function subtreeIds(
    id: string,
    categories: readonly Category[],
): ReadonlySet<string> {
    const ids = new Set([id]);

    for (const node of flattenTree(categories)) {
        if (
            node.category.parentId !== null &&
            ids.has(node.category.parentId)
        ) {
            ids.add(node.category.id);
        }
    }

    return ids;
}

/** Whether the category has sub-categories. */
export function hasChildren(
    id: string,
    categories: readonly Category[],
): boolean {
    return categories.some((category) => category.parentId === id);
}
