import {
    defaultMetadataField,
    type Ebook,
    type EbookSortField,
    NO_STATUS_LABEL,
    ORGANIZATION_FIELD_NAMES,
} from '@coorpus/rest-contract';
import { Link } from '@tanstack/react-router';
import type { ReactElement, ReactNode } from 'react';

import { classNames } from '../../../lib/class-names';
import choiceStyles from '../../../ui/Choice.module.css';
import { Icon } from '../../../ui/Icon';
import { formatYear } from '../../metadata/field-values';
import {
    type OrganizationLabels,
    useOrganizationLabels,
} from '../../organization/organization-fields';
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

/** The list view: one row per e-book, a category read as its path. */
export function EbookTable({
    ebooks,
    sort,
    selecting,
    selected,
    onToggleSelected,
    onToggleAll,
}: EbookTableProps): ReactElement {
    const labels = useOrganizationLabels();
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
                <Heading field="title" sort={sort}>
                    {defaultMetadataField('title').name}
                </Heading>
                <Heading wide field="authors" sort={sort}>
                    {defaultMetadataField('authors').name}
                </Heading>
                <Heading wide field="category" sort={sort}>
                    {ORGANIZATION_FIELD_NAMES.category}
                </Heading>
                <Heading wide field="status" sort={sort}>
                    {ORGANIZATION_FIELD_NAMES.status}
                </Heading>
                <Heading wide field="year" sort={sort}>
                    {defaultMetadataField('year').name}
                </Heading>
                <Heading>Format</Heading>
            </div>
            <ul className={styles.table}>
                {ebooks.map((ebook) => (
                    <li key={ebook.id}>
                        {selecting ? (
                            <SelectableRow
                                ebook={ebook}
                                labels={labels}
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
                                <RowCells ebook={ebook} labels={labels} />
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
    readonly labels: OrganizationLabels;
    readonly selected: boolean;
    readonly onToggle: () => void;
}

function SelectableRow({
    ebook,
    labels,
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
            <RowCells ebook={ebook} labels={labels} />
        </label>
    );
}

interface RowCellsProps {
    readonly ebook: Ebook;
    readonly labels: OrganizationLabels;
}

function RowCells({ ebook, labels }: RowCellsProps): ReactElement {
    const category =
        ebook.categoryId === null
            ? undefined
            : labels.category.get(ebook.categoryId);
    const status =
        ebook.statusId === null ? undefined : labels.status.get(ebook.statusId);

    return (
        <>
            <EbookCover ebook={ebook} size="thumbnail" />
            <span className={styles.title}>{ebook.title}</span>
            {ebook.authors.length === 0 ? (
                <Missing />
            ) : (
                <span className={classNames(styles.text, styles.wideOnly)}>
                    {ebook.authors.join(', ')}
                </span>
            )}
            {category === undefined ? (
                <Missing />
            ) : (
                <span className={classNames(styles.text, styles.wideOnly)}>
                    {category}
                </span>
            )}
            {status === undefined ? (
                <span className={classNames(styles.missing, styles.wideOnly)}>
                    {NO_STATUS_LABEL}
                </span>
            ) : (
                <span className={classNames(styles.text, styles.wideOnly)}>
                    {status}
                </span>
            )}
            {ebook.year === null ? (
                <Missing />
            ) : (
                <span className={styles.wideOnly}>
                    {formatYear(ebook.year)}
                </span>
            )}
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

interface HeadingProps {
    readonly wide?: boolean;
    /** The column's field, to show an arrow while the catalog sorts by it. */
    readonly field?: EbookSortField;
    readonly sort?: CatalogSort;
    readonly children: ReactNode;
}

function Heading({
    wide = false,
    field,
    sort,
    children,
}: HeadingProps): ReactElement {
    return (
        <span className={classNames(styles.heading, wide && styles.wideOnly)}>
            {children}
            {field !== undefined && sort?.field === field ? (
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
    );
}

/** A field without a value. */
function Missing(): ReactElement {
    return (
        <span className={classNames(styles.missing, styles.wideOnly)}>—</span>
    );
}
