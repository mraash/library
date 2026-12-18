import type { Category, Ebook } from '@coorpus/rest-contract';

/** The key of the group of e-books in no category. */
export const UNCATEGORIZED_KEY = 'uncategorized';

/** A category in the catalog's tree view, or the group of the rest. */
export interface EbookTreeGroup {
    /** The category's id, or UNCATEGORIZED_KEY. */
    readonly key: string;
    /** Null for the e-books in no category. */
    readonly category: Category | null;
    /** 0 for a top-level category and for the uncategorized group. */
    readonly depth: number;
    /** The e-books directly in this category, in the catalog's order. */
    readonly ebooks: readonly Ebook[];
    readonly children: readonly EbookTreeGroup[];
}

/**
 * Every category with the e-books in it, siblings in the order the
 * categories come in, then a group of the e-books in no category when
 * there are any. An e-book keeps its place in the order it comes in.
 */
export function buildEbookTree(
    categories: readonly Category[],
    ebooks: readonly Ebook[],
): EbookTreeGroup[] {
    const known = new Set(categories.map((category) => category.id));
    const childrenOf = new Map<string | null, Category[]>();
    const ebooksOf = new Map<string, Ebook[]>();
    const uncategorized: Ebook[] = [];

    for (const category of categories) {
        const siblings = childrenOf.get(category.parentId) ?? [];

        siblings.push(category);
        childrenOf.set(category.parentId, siblings);
    }

    for (const ebook of ebooks) {
        // A category deleted since the e-books were read counts as none.
        if (ebook.categoryId === null || !known.has(ebook.categoryId)) {
            uncategorized.push(ebook);
            continue;
        }

        const inCategory = ebooksOf.get(ebook.categoryId) ?? [];

        inCategory.push(ebook);
        ebooksOf.set(ebook.categoryId, inCategory);
    }

    const groupsUnder = (
        parentId: string | null,
        depth: number,
    ): EbookTreeGroup[] =>
        (childrenOf.get(parentId) ?? []).map((category) => {
            const children = groupsUnder(category.id, depth + 1);
            const own = ebooksOf.get(category.id) ?? [];

            return {
                key: category.id,
                category,
                depth,
                ebooks: own,
                children,
            };
        });

    const groups = groupsUnder(null, 0);

    return uncategorized.length === 0
        ? groups
        : [
              ...groups,
              {
                  key: UNCATEGORIZED_KEY,
                  category: null,
                  depth: 0,
                  ebooks: uncategorized,
                  children: [],
              },
          ];
}

/** The ids of the e-books in open groups, from top to bottom. */
export function shownEbookIds(
    groups: readonly EbookTreeGroup[],
    collapsed: ReadonlySet<string>,
): string[] {
    return groups
        .filter((group) => !collapsed.has(group.key))
        .flatMap((group) => [
            ...shownEbookIds(group.children, collapsed),
            ...group.ebooks.map((ebook) => ebook.id),
        ]);
}

/** The keys of every group in the tree, nested ones included. */
export function groupKeys(groups: readonly EbookTreeGroup[]): string[] {
    return groups.flatMap((group) => [group.key, ...groupKeys(group.children)]);
}
