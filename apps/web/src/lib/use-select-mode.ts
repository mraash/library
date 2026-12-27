import { useState } from 'react';

import {
    applyGesture,
    EMPTY_SELECTION,
    type Selection,
    type SelectItem,
    toggleItems,
} from './selection';
import { useClearSelection } from './use-clear-selection';

/** Select mode of a page that lists items, and what is selected in it. */
export interface SelectMode {
    readonly selecting: boolean;
    readonly selected: ReadonlySet<string>;
    /** Turns select mode on or off, with nothing selected. */
    readonly setSelecting: (selecting: boolean) => void;
    /** Turns select mode on too, for a click with Ctrl or Shift. */
    readonly select: SelectItem;
    /** Selects all the items, or none when all are selected already. */
    readonly toggleAll: (ids: readonly string[]) => void;
}

export function useSelectMode(): SelectMode {
    const [selecting, setSelecting] = useState(false);
    const [selection, setSelection] = useState<Selection>(EMPTY_SELECTION);

    useClearSelection(selecting, () => {
        // Select mode outlasts the selection, so that a plain click goes on
        // selecting; with nothing selected, the same gesture ends it.
        if (selection.ids.size > 0) {
            setSelection(EMPTY_SELECTION);
        } else {
            setSelecting(false);
        }
    });

    return {
        selecting,
        selected: selection.ids,
        setSelecting: (next) => {
            setSelecting(next);
            setSelection(EMPTY_SELECTION);
        },
        select: (id, gesture, order) => {
            setSelecting(true);
            setSelection((current) =>
                applyGesture(current, id, gesture, order),
            );
        },
        toggleAll: (ids) => {
            setSelection((current) => toggleItems(current, ids));
        },
    };
}
