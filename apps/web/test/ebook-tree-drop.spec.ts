import type { Category, Ebook } from '@coorpus/rest-contract';
import { describe, expect, it } from 'vitest';

import {
    canDrop,
    categoryDragId,
    dragItemOf,
    dropTargetId,
    dropTargetOf,
    ebookDragId,
    type TreeDragItem,
    type TreeDropTarget,
} from '../src/features/ebook/ebook-tree-drop';

function category(
    id: string,
    name: string,
    parentId: string | null = null,
): Category {
    return { id, name, parentId, ebookCount: 0 };
}

function ebook(id: string, categoryId: string | null): Ebook {
    return {
        id,
        slug: id,
        title: id,
        authors: [],
        language: null,
        publisher: null,
        year: null,
        isbn: null,
        series: null,
        seriesNumber: null,
        description: null,
        tags: [],
        customFields: [],
        categoryId,
        statusId: null,
        format: null,
        filename: null,
        fileSizeBytes: null,
        hasCover: false,
        coverPageAdded: false,
        createdAt: '2026-12-14T00:00:00.000Z',
        updatedAt: '2026-12-14T00:00:00.000Z',
    };
}

// science > physics > quantum; history; a second "Physics" under history.
const SCIENCE = category('science', 'Science');
const PHYSICS = category('physics', 'Physics', 'science');
const QUANTUM = category('quantum', 'Quantum', 'physics');
const HISTORY = category('history', 'History');
const HISTORY_PHYSICS = category('history-physics', 'physics', 'history');
const CATEGORIES = [SCIENCE, PHYSICS, QUANTUM, HISTORY, HISTORY_PHYSICS];

const TOP_LEVEL: TreeDropTarget = { kind: 'topLevel' };
const UNCATEGORIZED: TreeDropTarget = { kind: 'uncategorized' };

function into(categoryId: string): TreeDropTarget {
    return { kind: 'category', categoryId };
}

function movingEbooks(...ebooks: readonly Ebook[]): TreeDragItem {
    return { kind: 'ebooks', ebooks };
}

function moving(moved: Category): TreeDragItem {
    return { kind: 'category', category: moved };
}

describe('tree drops', () => {
    describe('of an e-book', () => {
        const inPhysics = movingEbooks(ebook('a', 'physics'));
        const inNone = movingEbooks(ebook('b', null));

        it('go to another category or to none', () => {
            expect(canDrop(inPhysics, into('history'), CATEGORIES)).toBe(true);
            expect(canDrop(inPhysics, UNCATEGORIZED, CATEGORIES)).toBe(true);
            expect(canDrop(inNone, into('science'), CATEGORIES)).toBe(true);
        });

        it('change nothing on the group they are in', () => {
            expect(canDrop(inPhysics, into('physics'), CATEGORIES)).toBe(false);
            expect(canDrop(inNone, UNCATEGORIZED, CATEGORIES)).toBe(false);
        });

        it('count a deleted category as none', () => {
            const orphan = movingEbooks(ebook('c', 'deleted'));

            expect(canDrop(orphan, UNCATEGORIZED, CATEGORIES)).toBe(false);
        });

        it('never go to the top level', () => {
            expect(canDrop(inPhysics, TOP_LEVEL, CATEGORIES)).toBe(false);
        });
    });

    describe('of several e-books', () => {
        it('go where at least one of them is not yet', () => {
            const mixed = movingEbooks(
                ebook('a', 'physics'),
                ebook('b', 'history'),
            );

            expect(canDrop(mixed, into('physics'), CATEGORIES)).toBe(true);
            expect(canDrop(mixed, into('history'), CATEGORIES)).toBe(true);
            expect(canDrop(mixed, UNCATEGORIZED, CATEGORIES)).toBe(true);
            expect(canDrop(mixed, TOP_LEVEL, CATEGORIES)).toBe(false);
        });

        it('change nothing on the group all of them are in', () => {
            const together = movingEbooks(
                ebook('a', 'physics'),
                ebook('b', 'physics'),
            );

            expect(canDrop(together, into('physics'), CATEGORIES)).toBe(false);
        });
    });

    describe('of a category', () => {
        it('go under another category or to the top level', () => {
            expect(canDrop(moving(QUANTUM), into('history'), CATEGORIES)).toBe(
                true,
            );
            expect(canDrop(moving(QUANTUM), TOP_LEVEL, CATEGORIES)).toBe(true);
        });

        it('change nothing under the parent they have', () => {
            expect(canDrop(moving(PHYSICS), into('science'), CATEGORIES)).toBe(
                false,
            );
            expect(canDrop(moving(SCIENCE), TOP_LEVEL, CATEGORIES)).toBe(false);
        });

        it('never go under themselves or their sub-categories', () => {
            expect(canDrop(moving(SCIENCE), into('science'), CATEGORIES)).toBe(
                false,
            );
            expect(canDrop(moving(SCIENCE), into('quantum'), CATEGORIES)).toBe(
                false,
            );
        });

        it('never go beside a sibling of the same name, ignoring case', () => {
            expect(canDrop(moving(PHYSICS), into('history'), CATEGORIES)).toBe(
                false,
            );
        });

        it('never go to the e-books in no category', () => {
            expect(canDrop(moving(QUANTUM), UNCATEGORIZED, CATEGORIES)).toBe(
                false,
            );
        });
    });

    describe('find the dragged item by its id', () => {
        const a = ebook('a', null);
        const b = ebook('b', 'physics');
        const c = ebook('c', 'history');
        const ebooks = [a, b, c];

        it('as a single e-book when none is selected', () => {
            expect(
                dragItemOf(ebookDragId('a'), ebooks, new Set(), CATEGORIES),
            ).toEqual(movingEbooks(a));
        });

        it('as every selected e-book in the tree when it is selected', () => {
            const selected = new Set(['c', 'a', 'filtered-out']);

            expect(
                dragItemOf(ebookDragId('c'), ebooks, selected, CATEGORIES),
            ).toEqual(movingEbooks(a, c));
        });

        it('as itself alone when only others are selected', () => {
            const selected = new Set(['a', 'c']);

            expect(
                dragItemOf(ebookDragId('b'), ebooks, selected, CATEGORIES),
            ).toEqual(movingEbooks(b));
        });

        it('as a category', () => {
            expect(
                dragItemOf(
                    categoryDragId('physics'),
                    ebooks,
                    new Set(),
                    CATEGORIES,
                ),
            ).toEqual(moving(PHYSICS));
        });

        it('as nothing when it is gone', () => {
            expect(
                dragItemOf(ebookDragId('gone'), ebooks, new Set(), CATEGORIES),
            ).toBeNull();
        });
    });

    it('find targets again by their ids', () => {
        for (const target of [into('physics'), UNCATEGORIZED, TOP_LEVEL]) {
            expect(dropTargetOf(dropTargetId(target))).toEqual(target);
        }
    });
});
