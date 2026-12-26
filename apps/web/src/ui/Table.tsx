import type { CSSProperties, ReactElement, ReactNode } from 'react';

import { classNames } from '../lib/class-names';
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

interface TableProps<Item> {
    readonly columns: readonly TableColumn<Item>[];
    readonly groups: readonly TableGroup<Item>[];
    /** Unique within the group. */
    readonly itemKey: (item: Item) => string;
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
}: TableProps<Item>): ReactElement {
    const tracks = {
        '--tracks': gridTracks(columns),
        '--narrow-tracks': gridTracks(
            columns.filter((column) => !isWideOnly(column)),
        ),
    } as CSSProperties;

    return (
        <div role="table" className={styles.table} style={tracks}>
            <div role="rowgroup" className={styles.group}>
                <div role="row" className={styles.row}>
                    {columns.map((column) => (
                        <ColumnHeading key={column.key} column={column} />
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
                        <div
                            key={itemKey(item)}
                            role="row"
                            className={styles.row}
                        >
                            {columns.map((column) => (
                                <Cell
                                    key={column.key}
                                    column={column}
                                    item={item}
                                />
                            ))}
                        </div>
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
}: {
    readonly column: TableColumn<Item>;
}): ReactElement {
    if (column.kind === 'actions') {
        return <div role="columnheader" aria-label={column.label} />;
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
            {column.heading}
        </div>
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
