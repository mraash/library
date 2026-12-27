import { i18n } from '@lingui/core';
import { I18nProvider } from '@lingui/react';
import { act, createElement, type ReactElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import {
    afterEach,
    beforeAll,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

import { useSelectMode } from '../src/lib/use-select-mode';
import { Table, type TableColumn, type TableGroup } from '../src/ui/Table';

interface Row {
    readonly name: string;
    readonly editable: boolean;
}

const COLUMNS: readonly TableColumn<Row>[] = [
    {
        kind: 'content',
        key: 'name',
        heading: 'Name',
        fill: true,
        cell: (row) => row.name,
    },
    {
        kind: 'actions',
        key: 'actions',
        label: 'Actions',
        slots: [
            () => createElement('button', null, 'view'),
            (row) =>
                row.editable ? createElement('button', null, 'edit') : null,
            () => createElement('button', null, 'delete'),
        ],
    },
];

const FULL: Row = { name: 'Full', editable: true };
const PARTIAL: Row = { name: 'Partial', editable: false };

function render(groups: readonly TableGroup<Row>[]): void {
    document.body.innerHTML = renderToStaticMarkup(
        createElement(Table<Row>, {
            columns: COLUMNS,
            groups,
            itemKey: (row) => row.name,
        }),
    );
}

function textsOf(selector: string): (string | null)[] {
    return [...document.querySelectorAll(selector)].map(
        (element) => element.textContent,
    );
}

/** The text in each slot of each row's action cell. */
function slotTexts(): (string | null)[][] {
    return [...document.querySelectorAll('[role="cell"]:last-child')].map(
        (cell) => [...cell.children].map((slot) => slot.textContent),
    );
}

describe('Table', () => {
    beforeAll(() => {
        // Lets act() flush what a click changes.
        vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
        i18n.loadAndActivate({ locale: 'en', messages: {} });
    });

    beforeEach(() => {
        document.body.innerHTML = '';
    });

    it('keeps an empty slot in its place', () => {
        render([{ key: 'all', heading: null, items: [FULL, PARTIAL] }]);

        expect(slotTexts()).toEqual([
            ['view', 'edit', 'delete'],
            ['view', '', 'delete'],
        ]);
    });

    it('draws a heading over each group that has one', () => {
        render([
            { key: 'first', heading: 'First', items: [FULL] },
            { key: 'second', heading: 'Second', items: [PARTIAL] },
        ]);

        expect(textsOf('[role="rowheader"]')).toEqual(['First', 'Second']);
        expect(
            document
                .querySelector('[role="rowheader"]')
                ?.getAttribute('aria-colspan'),
        ).toBe('2');
        expect(textsOf('[role="cell"]:first-child')).toEqual([
            'Full',
            'Partial',
        ]);
    });

    it('draws no group heading when it is null', () => {
        render([{ key: 'all', heading: null, items: [FULL] }]);

        expect(textsOf('[role="rowheader"]')).toEqual([]);
        expect(textsOf('[role="columnheader"]')).toEqual(['Name', '']);
    });

    describe('with rows that can be selected', () => {
        let root: Root;

        beforeEach(() => {
            const container = document.createElement('div');

            document.body.append(container);
            root = createRoot(container);
            act(() => {
                root.render(
                    createElement(I18nProvider, {
                        i18n,
                        children: createElement(SelectableTable),
                    }),
                );
            });
        });

        afterEach(() => {
            act(() => {
                root.unmount();
            });
        });

        it('turns select mode on by a click with Ctrl only', () => {
            click(element('First'));
            expect(selectionStates()).toEqual([null, null, null, null]);

            click(element('First'), { ctrlKey: true });
            // The second row cannot be selected.
            expect(selectionStates()).toEqual(['true', null, 'false', 'false']);
        });

        it('has only the checkbox that selects every row', () => {
            expect(document.querySelectorAll('input')).toHaveLength(0);

            click(element('First'), { ctrlKey: true });
            const checkboxes = document.querySelectorAll('input');

            expect(checkboxes).toHaveLength(1);
            checkboxes.forEach((checkbox) => {
                click(checkbox);
            });
            expect(selectionStates()).toEqual(['true', null, 'true', 'true']);
        });

        it('selects by any click in select mode, and a range with Shift', () => {
            click(element('First'), { ctrlKey: true });
            click(element('First'));
            click(element('Second'));
            click(element('Third'), { shiftKey: true });

            expect(selectionStates()).toEqual(['false', null, 'true', 'true']);
        });

        it('selects by Space on the row, but not on a button in it', () => {
            click(element('First'), { ctrlKey: true });
            pressSpace(element('delete Second'));
            expect(selectionStates()).toEqual(['true', null, 'false', 'false']);

            pressSpace(rowOf('Second'));
            expect(selectionStates()).toEqual(['true', null, 'true', 'false']);
        });

        it('takes a click with Ctrl on a link, but not on a button', () => {
            expect(click(element('delete Second'), { ctrlKey: true })).toBe(
                true,
            );
            expect(selectionStates()).toEqual([null, null, null, null]);

            // False: the browser does not open the link.
            expect(click(element('open Second'), { ctrlKey: true })).toBe(
                false,
            );
            expect(selectionStates()).toEqual(['false', null, 'true', 'false']);
        });

        it('leaves the row that cannot be selected alone', () => {
            expect(click(element('open Fixed'), { ctrlKey: true })).toBe(true);
            expect(selectionStates()).toEqual([null, null, null, null]);
        });
    });
});

const SELECTABLE_COLUMNS: readonly TableColumn<Row>[] = [
    {
        kind: 'content',
        key: 'name',
        heading: 'Name',
        cell: (row) => createElement('span', null, row.name),
    },
    {
        kind: 'content',
        key: 'link',
        heading: 'Link',
        cell: (row) =>
            createElement('a', { href: '#link' }, `open ${row.name}`),
    },
    {
        kind: 'actions',
        key: 'actions',
        label: 'Actions',
        slots: [(row) => createElement('button', null, `delete ${row.name}`)],
    },
];

const SELECTABLE_ROWS: readonly Row[] = [
    { name: 'First', editable: true },
    { name: 'Fixed', editable: false },
    { name: 'Second', editable: true },
    { name: 'Third', editable: true },
];

function SelectableTable(): ReactElement {
    return createElement(Table<Row>, {
        columns: SELECTABLE_COLUMNS,
        groups: [{ key: 'all', heading: null, items: SELECTABLE_ROWS }],
        itemKey: (row) => row.name,
        selection: {
            mode: useSelectMode(),
            canSelect: (row) => row.editable,
        },
    });
}

/** The innermost element with exactly this text. */
function element(text: string): Element {
    const found = [...document.querySelectorAll('span, a, button')].find(
        (candidate) =>
            candidate.children.length === 0 && candidate.textContent === text,
    );

    if (found === undefined) {
        throw new Error(`No element reads "${text}"`);
    }

    return found;
}

/** Returns false when the browser's own action was prevented. */
function click(target: Element, modifiers: MouseEventInit = {}): boolean {
    const event = new MouseEvent('click', {
        bubbles: true,
        cancelable: true,
        ...modifiers,
    });

    act(() => {
        target.dispatchEvent(event);
    });

    return !event.defaultPrevented;
}

function pressSpace(target: Element): void {
    act(() => {
        target.dispatchEvent(
            new KeyboardEvent('keydown', {
                key: ' ',
                bubbles: true,
                cancelable: true,
            }),
        );
    });
}

function rowOf(text: string): Element {
    const row = element(text).closest('[role="row"]');

    if (row === null) {
        throw new Error(`"${text}" is not in a row`);
    }

    return row;
}

/** Whether each row reads as selected; null for one not to be selected. */
function selectionStates(): (string | null)[] {
    return SELECTABLE_ROWS.map(({ name }) =>
        rowOf(name).getAttribute('aria-selected'),
    );
}
