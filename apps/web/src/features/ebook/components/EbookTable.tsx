import type { Ebook } from '@coorpus/rest-contract';
import { Link } from '@tanstack/react-router';
import type { ReactElement, ReactNode } from 'react';

import { classNames } from '../../../lib/class-names';
import choiceStyles from '../../../ui/Choice.module.css';
import { Icon } from '../../../ui/Icon';
import type { CatalogSort } from '../catalog';
import { EbookCover } from './EbookCover';
import styles from './EbookTable.module.css';
import { FormatBadge } from './FormatBadge';

const SORT_ARROW_SIZE = 14;

interface EbookTableProps {
    readonly ebooks: readonly Ebook[];
    readonly sort: CatalogSort;
    /** In select mode a row toggles its selection instead of opening. */
    readonly selecting: boolean;
    readonly selected: ReadonlySet<string>;
    readonly onToggleSelected: (id: string) => void;
    readonly onToggleAll: () => void;
}

/**
 * The list view. Authors, category, status and year have no data behind them
 * yet, so those columns show the design's empty-value dash.
 */
export function EbookTable({
    ebooks,
    sort,
    selecting,
    selected,
    onToggleSelected,
    onToggleAll,
}: EbookTableProps): ReactElement {
    const selectedOnPage = ebooks.filter((ebook) =>
        selected.has(ebook.id),
    ).length;

    return (
        <div className={classNames(selecting && styles.selecting)}>
            <div className={styles.row}>
                {selecting ? (
                    <input
                        type="checkbox"
                        aria-label="Select all on this page"
                        className={choiceStyles.checkbox}
                        checked={
                            ebooks.length > 0 &&
                            selectedOnPage === ebooks.length
                        }
                        ref={(element) => {
                            if (element !== null) {
                                element.indeterminate =
                                    selectedOnPage > 0 &&
                                    selectedOnPage < ebooks.length;
                            }
                        }}
                        onChange={onToggleAll}
                    />
                ) : null}
                <span />
                <span className={styles.heading}>
                    Title
                    {sort.field === 'title' ? (
                        <Icon
                            name={
                                sort.direction === 'asc'
                                    ? 'arrow_upward'
                                    : 'arrow_downward'
                            }
                            size={SORT_ARROW_SIZE}
                        />
                    ) : null}
                </span>
                <Heading wide>Authors</Heading>
                <Heading wide>Category</Heading>
                <Heading wide>Status</Heading>
                <Heading wide>Year</Heading>
                <Heading>Format</Heading>
            </div>
            <ul className={styles.table}>
                {ebooks.map((ebook) => (
                    <li key={ebook.id}>
                        {selecting ? (
                            <SelectableRow
                                ebook={ebook}
                                selected={selected.has(ebook.id)}
                                onToggle={() => {
                                    onToggleSelected(ebook.id);
                                }}
                            />
                        ) : (
                            <Link
                                to="/ebooks/$ebookId"
                                params={{ ebookId: ebook.id }}
                                className={styles.row}
                            >
                                <RowCells ebook={ebook} />
                            </Link>
                        )}
                    </li>
                ))}
            </ul>
        </div>
    );
}

interface SelectableRowProps {
    readonly ebook: Ebook;
    readonly selected: boolean;
    readonly onToggle: () => void;
}

function SelectableRow({
    ebook,
    selected,
    onToggle,
}: SelectableRowProps): ReactElement {
    return (
        <label className={classNames(styles.row, selected && styles.selected)}>
            <input
                type="checkbox"
                aria-label={`Select ${ebook.title}`}
                className={choiceStyles.checkbox}
                checked={selected}
                onChange={onToggle}
            />
            <RowCells ebook={ebook} />
        </label>
    );
}

function RowCells({ ebook }: { readonly ebook: Ebook }): ReactElement {
    return (
        <>
            <EbookCover ebook={ebook} size="thumbnail" />
            <span className={styles.title}>{ebook.title}</span>
            <Missing />
            <Missing />
            <Missing />
            <Missing />
            <span>
                {ebook.format === null ? (
                    <span className={styles.missing}>—</span>
                ) : (
                    <FormatBadge format={ebook.format} />
                )}
            </span>
        </>
    );
}

function Heading({
    wide = false,
    children,
}: {
    readonly wide?: boolean;
    readonly children: ReactNode;
}): ReactElement {
    return (
        <span className={classNames(styles.heading, wide && styles.wideOnly)}>
            {children}
        </span>
    );
}

/** A value of a field that does not exist yet. */
function Missing(): ReactElement {
    return (
        <span className={classNames(styles.missing, styles.wideOnly)}>—</span>
    );
}
