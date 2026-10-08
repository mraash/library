import type { ReactElement } from 'react';

import { Button } from '../../../ui/Button';
import { Select } from '../../../ui/Select';
import { EBOOK_FORMATS, type FormatCondition, NEW_CONDITION } from '../catalog';
import type { EbookFormatFilter } from '../ebook.api';
import styles from './FilterConditions.module.css';

/** The fields the design filters on that have no data behind them yet. */
const UNAVAILABLE_FIELDS: readonly string[] = [
    'Status',
    'Category',
    'Authors',
    'Language',
    'Year',
    'Tags',
];

interface FilterConditionsProps {
    readonly value: FormatCondition | null;
    readonly onChange: (condition: FormatCondition | null) => void;
}

/**
 * The condition rows of a filter. Only the format can be filtered on, and
 * only to one value, so there is at most one row.
 */
export function FilterConditions({
    value,
    onChange,
}: FilterConditionsProps): ReactElement {
    return (
        <div className={styles.conditions}>
            {value === null ? null : (
                <div className={styles.condition}>
                    <Select aria-label="Field" defaultValue="format">
                        <option value="format">Format</option>
                        {UNAVAILABLE_FIELDS.map((field) => (
                            <option key={field} disabled>
                                {field}
                            </option>
                        ))}
                    </Select>
                    <Select aria-label="Operator" defaultValue="is">
                        <option value="is">is</option>
                    </Select>
                    <Select
                        aria-label="Value"
                        value={value.format}
                        onChange={(event) => {
                            onChange({
                                format: event.target.value as EbookFormatFilter,
                            });
                        }}
                    >
                        {EBOOK_FORMATS.map((format) => (
                            <option key={format} value={format}>
                                {format.toUpperCase()}
                            </option>
                        ))}
                    </Select>
                    <Button
                        variant="ghost"
                        size="small"
                        iconOnly
                        leadingIcon="close"
                        aria-label="Remove condition"
                        title="Remove condition"
                        onClick={() => {
                            onChange(null);
                        }}
                    />
                </div>
            )}
            <Button
                variant="ghost"
                size="small"
                leadingIcon="add"
                className={styles.addCondition}
                unavailable={value !== null}
                onClick={() => {
                    onChange(NEW_CONDITION);
                }}
            >
                Add condition
            </Button>
        </div>
    );
}
