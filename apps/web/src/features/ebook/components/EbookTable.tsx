import {
    type Ebook,
    type EbookSortField,
    NO_STATUS_LABEL,
} from '@coorpus/rest-contract';
import { Trans, useLingui } from '@lingui/react/macro';
import type { CSSProperties, ReactElement, ReactNode } from 'react';

import { classNames } from '../../../lib/class-names';
import type { SelectGesture, SelectItem } from '../../../lib/selection';
import { Checkbox } from '../../../ui/Checkbox';
import { Icon } from '../../../ui/Icon';
import {
    defaultFieldName,
    organizationFieldName,
} from '../../metadata/field-names';
import { formatYear } from '../../metadata/field-values';
import {
    type OrganizationLabels,
    useOrganizationLabels,
} from '../../organization/organization-fields';
import type { CatalogField, CatalogSort } from '../catalog';
import { EbookCover } from './EbookCover';
import styles from './EbookTable.module.css';
import { FormatBadge } from './FormatBadge';
import { SelectableEbookLink } from './SelectableEbookLink';

const SORT_ARROW_SIZE = 14;

/** The columns of fields that may not be active. */
interface ShownColumns {
    readonly authors: boolean;
    readonly year: boolean;
}

interface EbookTableProps {
    /** The active fields. */
    readonly fields: readonly CatalogField[];
    readonly ebooks: readonly Ebook[];
    readonly sort: CatalogSort;
    /** In select mode a row toggles its selection instead of opening. */
    readonly selecting: boolean;
    readonly selected: ReadonlySet<string>;
    /** Also called outside select mode, for a click with Ctrl or Shift. */
    readonly onSelect: SelectItem;
    readonly onToggleAll: () => void;
}

/** The list view: one row per e-book, a category read as its path. */
export function EbookTable({
    fields,
    ebooks,
    sort,
    selecting,
    selected,
    onSelect,
    onToggleAll,
}: EbookTableProps): ReactElement {
    const { t } = useLingui();
    const labels = useOrganizationLabels();
    const columns: ShownColumns = {
        authors: fields.some((field) => field.key === 'authors'),
        year: fields.some((field) => field.key === 'year'),
    };
    const selectedCount = ebooks.filter((ebook) =>
        selected.has(ebook.id),
    ).length;
    const select = (id: string, gesture: SelectGesture): void => {
        onSelect(
            id,
            gesture,
            ebooks.map((ebook) => ebook.id),
        );
    };

    return (
        <div style={{ '--tracks': gridTracks(columns) } as CSSProperties}>
            <div className={classNames(styles.row, styles.headings)}>
                {selecting ? (
                    <Checkbox
                        aria-label={t({
                            id: 'selection.selectAll',
                            message: 'Select all',
                        })}
                        checked={
                            ebooks.length > 0 && selectedCount === ebooks.length
                        }
                        indeterminate={
                            selectedCount > 0 && selectedCount < ebooks.length
                        }
                        onChange={onToggleAll}
                    />
                ) : (
                    <span />
                )}
                <Heading field="title" sort={sort}>
                    {defaultFieldName('title')}
                </Heading>
                {columns.authors ? (
                    <Heading wide field="authors" sort={sort}>
                        {defaultFieldName('authors')}
                    </Heading>
                ) : null}
                <Heading wide field="category" sort={sort}>
                    {organizationFieldName('category')}
                </Heading>
                <Heading wide field="status" sort={sort}>
                    {organizationFieldName('status')}
                </Heading>
                {columns.year ? (
                    <Heading wide field="year" sort={sort}>
                        {defaultFieldName('year')}
                    </Heading>
                ) : null}
                <Heading>
                    <Trans id="common.format">Format</Trans>
                </Heading>
            </div>
            <ul className={styles.table}>
                {ebooks.map((ebook) => (
                    <li key={ebook.id}>
                        <SelectableEbookLink
                            ebook={ebook}
                            selecting={selecting}
                            selected={selected.has(ebook.id)}
                            onSelect={(gesture) => {
                                select(ebook.id, gesture);
                            }}
                            className={classNames(
                                styles.row,
                                selected.has(ebook.id) && styles.selected,
                            )}
                        >
                            <RowCells
                                ebook={ebook}
                                labels={labels}
                                columns={columns}
                            />
                        </SelectableEbookLink>
                    </li>
                ))}
            </ul>
        </div>
    );
}

/** The widths of the columns, from the cover to the format. */
function gridTracks(columns: ShownColumns): string {
    return [
        '32px',
        'minmax(0, 2.2fr)',
        ...(columns.authors ? ['minmax(0, 1.4fr)'] : []),
        'minmax(0, 1.1fr)',
        '104px',
        ...(columns.year ? ['56px'] : []),
        '64px',
    ].join(' ');
}

interface RowCellsProps {
    readonly ebook: Ebook;
    readonly labels: OrganizationLabels;
    readonly columns: ShownColumns;
}

function RowCells({ ebook, labels, columns }: RowCellsProps): ReactElement {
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
            {!columns.authors ? null : ebook.authors.length === 0 ? (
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
            {!columns.year ? null : ebook.year === null ? (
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
