import { type ReactElement, useId } from 'react';

import { UNAVAILABLE_TITLE } from '../../../ui/button-look';
import choiceStyles from '../../../ui/Choice.module.css';
import overlayStyles from '../../../ui/Overlay.module.css';
import { Segmented, type SegmentedOption } from '../../../ui/Segmented';
import type { CatalogSort, CatalogSortField } from '../catalog';
import type { SortDirection } from '../ebook.api';
import styles from './SortOptions.module.css';

interface SortChoice {
    readonly key: string;
    readonly label: string;
    /** Null when the API cannot sort by the field yet. */
    readonly field: CatalogSortField | null;
}

const SORT_CHOICES: readonly SortChoice[] = [
    { key: 'title', label: 'Title', field: 'title' },
    { key: 'authors', label: 'Authors', field: null },
    { key: 'year', label: 'Year', field: null },
    { key: 'createdAt', label: 'Date added', field: 'createdAt' },
    { key: 'course', label: 'Course', field: null },
];

const DIRECTION_OPTIONS: readonly SegmentedOption<SortDirection>[] = [
    { value: 'asc', label: 'Ascending' },
    { value: 'desc', label: 'Descending' },
];

interface SortOptionsProps {
    readonly value: CatalogSort;
    readonly onChange: (sort: CatalogSort) => void;
}

/** The sort field as a list of radios, then the direction. */
export function SortOptions({
    value,
    onChange,
}: SortOptionsProps): ReactElement {
    const name = useId();

    return (
        <>
            <div role="radiogroup" aria-label="Sort by">
                {SORT_CHOICES.map((choice) => (
                    <label
                        key={choice.key}
                        className={overlayStyles.option}
                        title={
                            choice.field === null
                                ? UNAVAILABLE_TITLE
                                : undefined
                        }
                    >
                        <input
                            type="radio"
                            name={name}
                            className={choiceStyles.radio}
                            disabled={choice.field === null}
                            checked={choice.field === value.field}
                            onChange={() => {
                                if (choice.field !== null) {
                                    onChange({ ...value, field: choice.field });
                                }
                            }}
                        />
                        {choice.label}
                    </label>
                ))}
            </div>
            <div className={overlayStyles.separator} />
            <div className={styles.direction}>
                <Segmented
                    label="Sort direction"
                    options={DIRECTION_OPTIONS}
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
