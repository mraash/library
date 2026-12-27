import { useLingui } from '@lingui/react/macro';
import type { CSSProperties, MouseEvent, ReactElement, ReactNode } from 'react';

import { classNames } from '../lib/class-names';
import { clickGesture, modifierGesture } from '../lib/selection';
import type { SelectMode } from '../lib/use-select-mode';
import { Checkbox } from './Checkbox';
import styles from './Table.module.css';

/** A column of ordinary cells. */
export interface ContentColumn<Item> {
    readonly kind: 'content';
    readonly key: string;
    readonly heading: ReactNode;
    readonly cell: (item: Item) => ReactNode;
    /** Takes the width the other columns leave; they fit their content. */
    readonly fill?: boolean | undefined;
    /** Aligned to the right, with digits of equal width. */
    readonly numeric?: boolean | undefined;
    readonly tone?: 'strong' | 'muted' | undefined;
    /** Left out on a phone. */
    readonly wideOnly?: boolean | undefined;
}

/**
 * A column of icon buttons in fixed slots. A slot keeps its place in every
 * row: where it holds nothing there is a gap, and the others do not move.
 */
export interface ActionColumn<Item> {
    readonly kind: 'actions';
    readonly key: string;
    /** Read out in place of a visible heading. */
    readonly label: string;
    /** One function per slot, left to right; null leaves the slot empty. */
    readonly slots: readonly ((item: Item) => ReactElement | null)[];
}

export type TableColumn<Item> = ContentColumn<Item> | ActionColumn<Item>;

/** Rows that belong together, under a heading across the whole table. */
export interface TableGroup<Item> {
    readonly key: string;
    /** Null draws the rows without a heading. */
    readonly heading: ReactNode;
    readonly items: readonly Item[];
}

/**
 * Makes the rows selectable. A click with Ctrl or Shift on a row selects it
 * and turns select mode on; in select mode any click does, and so does Space.
 */
export interface TableSelection<Item> {
    /** What is selected is told by the keys of the items. */
    readonly mode: SelectMode;
    readonly canSelect: (item: Item) => boolean;
}

interface TableProps<Item> {
    readonly columns: readonly TableColumn<Item>[];
    readonly groups: readonly TableGroup<Item>[];
    /** Unique within the group, and in the whole table if it has a selection. */
    readonly itemKey: (item: Item) => string;
    /** Absent where no row can be selected. */
    readonly selection?: TableSelection<Item> | undefined;
}

/**
 * A heading row, then the items as rows, in one or more groups. Every row
 * shares the columns of one grid, so the groups line up with each other. The
 * roles stand in for table elements, which cannot be laid out as a grid
 * without losing their meaning in some browsers.
 */
export function Table<Item>({
    columns,
    groups,
    itemKey,
    selection,
}: TableProps<Item>): ReactElement {
    const tracks = {
        '--tracks': gridTracks(columns),
        '--narrow-tracks': gridTracks(
            columns.filter((column) => !isWideOnly(column)),
        ),
    } as CSSProperties;
    const selectableKeys =
        selection === undefined
            ? []
            : groups
                  .flatMap((group) => group.items)
                  .filter(selection.canSelect)
                  .map(itemKey);

    return (
        <div role="table" className={styles.table} style={tracks}>
            <div role="rowgroup" className={styles.group}>
                <div role="row" className={styles.row}>
                    {columns.map((column, index) => (
                        <ColumnHeading key={column.key} column={column}>
                            {index === 0 &&
                            selection?.mode.selecting === true ? (
                                <SelectAllCheckbox
                                    mode={selection.mode}
                                    keys={selectableKeys}
                                />
                            ) : null}
                        </ColumnHeading>
                    ))}
                </div>
            </div>
            {groups.map((group) => (
                <div key={group.key} role="rowgroup" className={styles.group}>
                    {group.heading === null ? null : (
                        <div role="row" className={styles.groupRow}>
                            <div
                                role="rowheader"
                                aria-colspan={columns.length}
                                className={styles.groupHeading}
                            >
                                {group.heading}
                            </div>
                        </div>
                    )}
                    {group.items.map((item) => (
                        <Row
                            key={itemKey(item)}
                            columns={columns}
                            item={item}
                            itemKey={itemKey(item)}
                            selection={selection}
                            selectableKeys={selectableKeys}
                        />
                    ))}
                </div>
            ))}
        </div>
    );
}

function isWideOnly<Item>(column: TableColumn<Item>): boolean {
    return column.kind === 'content' && column.wideOnly === true;
}

function gridTracks<Item>(columns: readonly TableColumn<Item>[]): string {
    return columns
        .map((column) =>
            column.kind === 'content' && column.fill === true
                ? 'minmax(0, 1fr)'
                : 'max-content',
        )
        .join(' ');
}

function ColumnHeading<Item>({
    column,
    children,
}: {
    readonly column: TableColumn<Item>;
    /** Shown before the heading. */
    readonly children: ReactNode;
}): ReactElement {
    if (column.kind === 'actions') {
        return (
            <div role="columnheader" aria-label={column.label}>
                {children}
            </div>
        );
    }

    return (
        <div
            role="columnheader"
            className={classNames(
                styles.heading,
                column.numeric === true && styles.numeric,
                column.wideOnly === true && styles.wideOnly,
            )}
        >
            {children}
            {column.heading}
        </div>
    );
}

function SelectAllCheckbox({
    mode,
    keys,
}: {
    readonly mode: SelectMode;
    readonly keys: readonly string[];
}): ReactElement {
    const { t } = useLingui();
    const selectedCount = keys.filter((key) => mode.selected.has(key)).length;

    return (
        <Checkbox
            className={styles.selectAll}
            aria-label={t({
                id: 'selection.selectAll',
                message: 'Select all',
            })}
            checked={keys.length > 0 && selectedCount === keys.length}
            indeterminate={selectedCount > 0 && selectedCount < keys.length}
            onChange={() => {
                mode.toggleAll(keys);
            }}
        />
    );
}

interface RowProps<Item> {
    readonly columns: readonly TableColumn<Item>[];
    readonly item: Item;
    readonly itemKey: string;
    readonly selection: TableSelection<Item> | undefined;
    /** Every row that can be selected, in the order shown. */
    readonly selectableKeys: readonly string[];
}

/** A click that selects does so anywhere on the row. */
function Row<Item>({
    columns,
    item,
    itemKey,
    selection,
    selectableKeys,
}: RowProps<Item>): ReactElement {
    const cells = columns.map((column) => (
        <Cell key={column.key} column={column} item={item} />
    ));

    if (selection?.canSelect(item) !== true) {
        return (
            <div role="row" className={styles.row}>
                {cells}
            </div>
        );
    }

    const { selecting, selected, select } = selection.mode;
    const isSelected = selected.has(itemKey);

    return (
        <div
            role="row"
            data-selectable
            aria-selected={selecting ? isSelected : undefined}
            tabIndex={selecting ? 0 : undefined}
            className={classNames(
                styles.row,
                selecting && styles.selectable,
                isSelected && styles.selected,
            )}
            onMouseDown={(event) => {
                // With Shift the browser would select the text up to here.
                if (modifierGesture(event) !== null && isOnRow(event)) {
                    event.preventDefault();
                }
            }}
            onClick={(event) => {
                const gesture = clickGesture(event, selecting);

                if (gesture === null || !isOnRow(event)) {
                    return;
                }

                // The browser would open the link in a new tab or window.
                if (isOnLink(event)) {
                    event.preventDefault();
                }

                select(itemKey, gesture, selectableKeys);
            }}
            onKeyDown={(event) => {
                // On a button in the row Space presses the button.
                if (
                    selecting &&
                    event.key === ' ' &&
                    event.target === event.currentTarget
                ) {
                    // It would scroll the page.
                    event.preventDefault();
                    select(
                        itemKey,
                        modifierGesture(event) ?? 'toggle',
                        selectableKeys,
                    );
                }
            }}
        >
            {cells}
        </div>
    );
}

/**
 * Whether the event is the row's to handle. A button keeps its clicks, and so
 * does a link its plain ones. A dialog opened from the row is not in it,
 * though its events come here through React.
 */
function isOnRow(event: MouseEvent<HTMLElement>): boolean {
    return (
        event.target instanceof Element &&
        event.currentTarget.contains(event.target) &&
        event.target.closest('button') === null &&
        (modifierGesture(event) !== null || !isOnLink(event))
    );
}

function isOnLink(event: MouseEvent<HTMLElement>): boolean {
    return (
        event.target instanceof Element && event.target.closest('a') !== null
    );
}

interface CellProps<Item> {
    readonly column: TableColumn<Item>;
    readonly item: Item;
}

function Cell<Item>({ column, item }: CellProps<Item>): ReactElement {
    if (column.kind === 'actions') {
        return (
            <div role="cell" className={styles.actions}>
                {column.slots.map((slot, index) => (
                    // The slots are fixed, so the place is the identity.
                    <span key={index} className={styles.slot}>
                        {slot(item)}
                    </span>
                ))}
            </div>
        );
    }

    return (
        <div
            role="cell"
            className={classNames(
                styles.cell,
                column.numeric === true && styles.numeric,
                column.tone !== undefined && styles[column.tone],
                column.wideOnly === true && styles.wideOnly,
            )}
        >
            {column.cell(item)}
        </div>
    );
}
