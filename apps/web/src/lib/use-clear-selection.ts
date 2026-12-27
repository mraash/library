import { useEffect, useEffectEvent } from 'react';

/**
 * What a click acts on; the selection bar and a table row that can be selected
 * count whole, gaps included.
 */
const CLICKABLE =
    'a, button, input, label, select, textarea, [role="toolbar"], [data-selectable]';

/** Open dialogs, popovers and menus: a click or Escape closes those first. */
const OVERLAY =
    '[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]';

const TEXT_FIELD = 'input:not([type="checkbox"]), select, textarea';

/**
 * While active, calls back to clear the selection on a click anywhere on
 * the page that hits nothing clickable, and on Escape.
 */
export function useClearSelection(active: boolean, clear: () => void): void {
    const onClear = useEffectEvent(clear);

    useEffect(
        () =>
            active
                ? listenForClear(() => {
                      onClear();
                  })
                : undefined,
        [active],
    );
}

/** Calls back on every such click and Escape until the returned stop. */
export function listenForClear(onClear: () => void): () => void {
    // Both ends of a click have to miss: a press on one row let go on
    // another clicks what is around them.
    let pressedBlank = false;

    const press = (event: Event): void => {
        pressedBlank = isBlank(event.target) && !isOverlayOpen();
    };

    const click = (event: MouseEvent): void => {
        // With a modifier it is a missed attempt to add to the selection.
        const modified = event.ctrlKey || event.metaKey || event.shiftKey;

        if (pressedBlank && !modified && isBlank(event.target)) {
            onClear();
        }

        pressedBlank = false;
    };

    const keyDown = (event: KeyboardEvent): void => {
        if (
            event.key === 'Escape' &&
            !event.defaultPrevented &&
            !isOverlayOpen() &&
            !matches(event.target, TEXT_FIELD)
        ) {
            onClear();
        }
    };

    // Before an overlay closes on the same press.
    document.addEventListener('pointerdown', press, { capture: true });
    document.addEventListener('click', click);
    document.addEventListener('keydown', keyDown);

    return () => {
        document.removeEventListener('pointerdown', press, { capture: true });
        document.removeEventListener('click', click);
        document.removeEventListener('keydown', keyDown);
    };
}

function isBlank(target: EventTarget | null): boolean {
    return target instanceof Element && target.closest(CLICKABLE) === null;
}

function isOverlayOpen(): boolean {
    return document.querySelector(OVERLAY) !== null;
}

function matches(target: EventTarget | null, selector: string): boolean {
    return target instanceof Element && target.matches(selector);
}
