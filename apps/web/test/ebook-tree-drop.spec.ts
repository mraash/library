import type { Category, Ebook } from '@coorpus/rest-contract';
import { describe, expect, it } from 'vitest';

import {
    canDrop,
    dragItemId,
    dragItemOf,
    dropTargetId,
    dropTargetOf,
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

function moving(moved: Category): TreeDragItem {
    return { kind: 'category', category: moved };
}

describe('tree drops', () => {
    describe('of an e-book', () => {
        const inPhysics: TreeDragItem = {
            kind: 'ebook',
            ebook: ebook('a', 'physics'),
        };
        const inNone: TreeDragItem = { kind: 'ebook', ebook: ebook('b', null) };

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
            const orphan: TreeDragItem = {
                kind: 'ebook',
                ebook: ebook('c', 'deleted'),
            };

            expect(canDrop(orphan, UNCATEGORIZED, CATEGORIES)).toBe(false);
        });

        it('never go to the top level', () => {
            expect(canDrop(inPhysics, TOP_LEVEL, CATEGORIES)).toBe(false);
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

    it('find items and targets again by their ids', () => {
        const item: TreeDragItem = { kind: 'ebook', ebook: ebook('a', null) };
        const ebooks = new Map([['a', item.ebook]]);
        const categories = new Map([['physics', PHYSICS]]);

        expect(dragItemOf(dragItemId(item), ebooks, categories)).toEqual(item);
        expect(
            dragItemOf(dragItemId(moving(PHYSICS)), ebooks, categories),
        ).toEqual(moving(PHYSICS));
        expect(dragItemOf('ebook:gone', ebooks, categories)).toBeNull();

        for (const target of [into('physics'), UNCATEGORIZED, TOP_LEVEL]) {
            expect(dropTargetOf(dropTargetId(target))).toEqual(target);
        }
    });
});
