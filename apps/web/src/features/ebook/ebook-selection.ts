/** The e-books picked in select mode. */
export interface EbookSelection {
    readonly ids: ReadonlySet<string>;
    /** The e-book last clicked, where a range starts; null for none. */
    readonly anchorId: string | null;
}

/**
 * What a click does to the selection: toggles the e-book, or selects
 * everything from the last clicked e-book to this one.
 */
export type SelectGesture = 'toggle' | 'range';

/** Selects by the gesture; the order is the one the e-books are shown in. */
export type SelectEbook = (
    id: string,
    gesture: SelectGesture,
    order: readonly string[],
) => void;

export const EMPTY_SELECTION: EbookSelection = {
    ids: new Set(),
    anchorId: null,
};

/** The selection after a gesture on the e-book. */
export function applyGesture(
    selection: EbookSelection,
    id: string,
    gesture: SelectGesture,
    order: readonly string[],
): EbookSelection {
    const ids = new Set(selection.ids);

    if (gesture === 'range') {
        for (const inRange of rangeBetween(selection.anchorId, id, order)) {
            ids.add(inRange);
        }
    } else if (!ids.delete(id)) {
        ids.add(id);
    }

    return { ids, anchorId: id };
}

/** Only the e-book itself when the start of the range is not shown. */
function rangeBetween(
    anchorId: string | null,
    id: string,
    order: readonly string[],
): readonly string[] {
    const from = anchorId === null ? -1 : order.indexOf(anchorId);
    const to = order.indexOf(id);

    return from === -1 || to === -1
        ? [id]
        : order.slice(Math.min(from, to), Math.max(from, to) + 1);
}

/** What Ctrl, Cmd or Shift makes of a click or a key; null without them. */
export function modifierGesture(
    event: Pick<MouseEvent, 'ctrlKey' | 'metaKey' | 'shiftKey'>,
): SelectGesture | null {
    if (event.shiftKey) {
        return 'range';
    }

    return event.ctrlKey || event.metaKey ? 'toggle' : null;
}
