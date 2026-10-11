import type { EbookSortField, SortDirection } from '@coorpus/rest-contract';
import { t } from '@lingui/core/macro';
import { useLingui } from '@lingui/react/macro';
import { type ReactElement, useId } from 'react';

import choiceStyles from '../../../ui/Choice.module.css';
import overlayStyles from '../../../ui/Overlay.module.css';
import { Segmented, type SegmentedOption } from '../../../ui/Segmented';
import type { CatalogField, CatalogSort } from '../catalog';
import styles from './SortOptions.module.css';

interface SortChoice {
    readonly field: EbookSortField;
    readonly label: string;
}

/** Fields that come first, in the design's order; the rest follow. */
const LEADING_FIELDS: readonly EbookSortField[] = ['title', 'authors', 'year'];

/**
 * Title, authors and year, then the date added, then every other field. A
 * long text sorts by its first letters only, which helps no one.
 */
function sortChoices(fields: readonly CatalogField[]): SortChoice[] {
    const sortable = fields.filter((field) => field.type !== 'longText');
    const choice = (field: CatalogField): SortChoice => ({
        field: field.key,
        label: field.name,
    });

    return [
        ...sortable
            .filter((field) => LEADING_FIELDS.includes(field.key))
            .map(choice),
        {
            field: 'createdAt',
            label: t({ id: 'sort.dateAdded', message: 'Date added' }),
        },
        ...sortable
            .filter((field) => !LEADING_FIELDS.includes(field.key))
            .map(choice),
    ];
}

function directionOptions(): readonly SegmentedOption<SortDirection>[] {
    return [
        {
            value: 'asc',
            label: t({ id: 'sort.ascending', message: 'Ascending' }),
        },
        {
            value: 'desc',
            label: t({ id: 'sort.descending', message: 'Descending' }),
        },
    ];
}

interface SortOptionsProps {
    readonly fields: readonly CatalogField[];
    readonly value: CatalogSort;
    readonly onChange: (sort: CatalogSort) => void;
}

/** The sort field as a list of radios, then the direction. */
export function SortOptions({
    fields,
    value,
    onChange,
}: SortOptionsProps): ReactElement {
    const name = useId();
    const { t } = useLingui();

    return (
        <>
            <div
                role="radiogroup"
                aria-label={t({ id: 'sort.by', message: 'Sort by' })}
                className={styles.choices}
            >
                {sortChoices(fields).map((choice) => (
                    <label key={choice.field} className={overlayStyles.option}>
                        <input
                            type="radio"
                            name={name}
                            className={choiceStyles.radio}
                            checked={choice.field === value.field}
                            onChange={() => {
                                onChange({ ...value, field: choice.field });
                            }}
                        />
                        {choice.label}
                    </label>
                ))}
            </div>
            <div className={overlayStyles.separator} />
            <div className={styles.direction}>
                <Segmented
                    label={t({
                        id: 'sort.direction',
                        message: 'Sort direction',
                    })}
                    options={directionOptions()}
                    value={value.direction}
                    fullWidth
                    onChange={(direction) => {
                        onChange({ ...value, direction });
                    }}
                />
            </div>
        </>
    );
}
