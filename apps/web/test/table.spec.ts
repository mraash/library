import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it } from 'vitest';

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
});
