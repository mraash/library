import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { listenForClear } from '../src/lib/use-clear-selection';

const onClear = vi.fn<() => void>();
let stop: () => void;

function element(id: string): HTMLElement {
    const found = document.getElementById(id);

    if (found === null) {
        throw new Error(`No element "${id}"`);
    }

    return found;
}

function press(id: string): void {
    element(id).dispatchEvent(new Event('pointerdown', { bubbles: true }));
}

function release(id: string, init: MouseEventInit = {}): void {
    element(id).dispatchEvent(
        new MouseEvent('click', { bubbles: true, cancelable: true, ...init }),
    );
}

function click(id: string, init: MouseEventInit = {}): void {
    press(id);
    release(id, init);
}

function escape(id: string): void {
    const event = new KeyboardEvent('keydown', {
        key: 'Escape',
        bubbles: true,
        cancelable: true,
    });

    element(id).dispatchEvent(event);
}

beforeEach(() => {
    document.body.innerHTML = `
        <main id="page">
            <div role="toolbar" id="bar"><b id="count">2 selected</b></div>
            <button type="button"><span id="category">IT</span></button>
            <a href="#book" id="link"><span id="book">Book</span></a>
            <div data-selectable><span id="row">Row</span></div>
            <input type="search" id="search" />
        </main>`;
    onClear.mockClear();
    stop = listenForClear(onClear);
});

afterEach(() => {
    stop();
    document.body.innerHTML = '';
});

describe('clearing the selection', () => {
    it('happens on a click that hits nothing clickable', () => {
        click('page');

        expect(onClear).toHaveBeenCalledOnce();
    });

    it('does not happen on a click on something clickable', () => {
        for (const id of [
            'bar',
            'count',
            'category',
            'book',
            'row',
            'search',
        ]) {
            click(id);
        }

        expect(onClear).not.toHaveBeenCalled();
    });

    it('does not happen on a click with a modifier key', () => {
        click('page', { ctrlKey: true });
        click('page', { metaKey: true });
        click('page', { shiftKey: true });

        expect(onClear).not.toHaveBeenCalled();
    });

    it('does not happen when the press was on a book', () => {
        press('book');
        release('page');

        expect(onClear).not.toHaveBeenCalled();
    });

    it('does not happen on the click or Escape that closes an overlay', () => {
        const overlay = document.createElement('div');

        overlay.setAttribute('role', 'dialog');
        document.body.append(overlay);

        press('page');
        // Closed by the press, before the click comes.
        overlay.remove();
        release('page');

        document.body.append(overlay);
        escape('page');

        expect(onClear).not.toHaveBeenCalled();
    });

    it('happens on Escape, also with a book focused', () => {
        escape('page');
        escape('link');

        expect(onClear).toHaveBeenCalledTimes(2);
    });

    it('does not happen on Escape in a text field or one already used', () => {
        const use = (event: Event): void => {
            event.preventDefault();
        };

        escape('search');
        window.addEventListener('keydown', use, { capture: true });
        escape('page');
        window.removeEventListener('keydown', use, { capture: true });

        expect(onClear).not.toHaveBeenCalled();
    });

    it('stops when told to', () => {
        stop();
        click('page');
        escape('page');

        expect(onClear).not.toHaveBeenCalled();
    });
});
