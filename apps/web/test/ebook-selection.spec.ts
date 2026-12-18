import { describe, expect, it } from 'vitest';

import {
    applyGesture,
    type EbookSelection,
    EMPTY_SELECTION,
} from '../src/features/ebook/ebook-selection';

const ORDER = ['a', 'b', 'c', 'd', 'e'];

function selection(
    ids: readonly string[],
    anchorId: string | null,
): EbookSelection {
    return { ids: new Set(ids), anchorId };
}

describe('e-book selection', () => {
    it('toggles one e-book and leaves the rest', () => {
        const one = applyGesture(EMPTY_SELECTION, 'b', 'toggle', ORDER);
        const two = applyGesture(one, 'd', 'toggle', ORDER);

        expect(two).toEqual(selection(['b', 'd'], 'd'));
        expect(applyGesture(two, 'b', 'toggle', ORDER)).toEqual(
            selection(['d'], 'b'),
        );
    });

    it('selects from the last clicked e-book to this one, either way', () => {
        expect(
            applyGesture(selection(['b'], 'b'), 'd', 'range', ORDER),
        ).toEqual(selection(['b', 'c', 'd'], 'd'));
        expect(
            applyGesture(selection(['d'], 'd'), 'b', 'range', ORDER),
        ).toEqual(selection(['b', 'c', 'd'], 'b'));
    });

    it('keeps what is selected outside the range', () => {
        expect(
            applyGesture(selection(['a', 'd'], 'd'), 'e', 'range', ORDER),
        ).toEqual(selection(['a', 'd', 'e'], 'e'));
    });

    it('selects only this e-book when no range can start', () => {
        expect(applyGesture(EMPTY_SELECTION, 'c', 'range', ORDER)).toEqual(
            selection(['c'], 'c'),
        );
        // The last clicked e-book is filtered out or in a closed category.
        expect(
            applyGesture(selection(['x'], 'x'), 'c', 'range', ORDER),
        ).toEqual(selection(['x', 'c'], 'c'));
    });
});
