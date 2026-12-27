/** The items picked in select mode. */
export interface Selection {
    readonly ids: ReadonlySet<string>;
    /** The item last clicked, where a range starts; null for none. */
    readonly anchorId: string | null;
}

/**
 * What a click does to the selection: toggles the item, or selects
 * everything from the last clicked item to this one.
 */
export type SelectGesture = 'toggle' | 'range';

/** Selects by the gesture; the order is the one the items are shown in. */
export type SelectItem = (
    id: string,
    gesture: SelectGesture,
    order: readonly string[],
) => void;

export const EMPTY_SELECTION: Selection = {
    ids: new Set(),
    anchorId: null,
};

/** The selection after a gesture on the item. */
export function applyGesture(
    selection: Selection,
    id: string,
    gesture: SelectGesture,
    order: readonly string[],
): Selection {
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

/** Selects all the items, or none of them when all are selected already. */
export function toggleItems(
    selection: Selection,
    items: readonly string[],
): Selection {
    const allSelected = items.every((id) => selection.ids.has(id));
    const ids = new Set(selection.ids);

    for (const id of items) {
        if (allSelected) {
            ids.delete(id);
        } else {
            ids.add(id);
        }
    }

    return { ...selection, ids };
}

/** Only the item itself when the start of the range is not shown. */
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

/**
 * What a click on an item that can be selected does to the selection. In
 * select mode any click selects, else only one with Ctrl, Cmd or Shift; null
 * leaves the click to what it does without a selection.
 */
export function clickGesture(
    event: Pick<MouseEvent, 'ctrlKey' | 'metaKey' | 'shiftKey'>,
    selecting: boolean,
): SelectGesture | null {
    return modifierGesture(event) ?? (selecting ? 'toggle' : null);
}
