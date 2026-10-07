import type { ReactElement } from 'react';

import fieldStyles from '../../../ui/Field.module.css';
import type {
    EbookFormatFilter,
    EbookSortField,
    SortDirection,
} from '../ebook.api';
import styles from './EbookFilterBar.module.css';

export interface EbookFilters {
    readonly search: string;
    readonly format: EbookFormatFilter | '';
    readonly sortBy: EbookSortField;
    readonly sortDir: SortDirection;
}

interface EbookFilterBarProps {
    readonly filters: EbookFilters;
    readonly onChange: (filters: EbookFilters) => void;
}

export function EbookFilterBar({
    filters,
    onChange,
}: EbookFilterBarProps): ReactElement {
    return (
        <div className={styles.bar}>
            <input
                type="search"
                placeholder="Search by title"
                className={fieldStyles.control}
                value={filters.search}
                onChange={(event) => {
                    onChange({ ...filters, search: event.target.value });
                }}
            />
            <select
                className={fieldStyles.control}
                value={filters.format}
                onChange={(event) => {
                    onChange({
                        ...filters,
                        format: event.target.value as EbookFilters['format'],
                    });
                }}
            >
                <option value="">All formats</option>
                <option value="pdf">PDF</option>
                <option value="epub">EPUB</option>
                <option value="fb2">FB2</option>
            </select>
            <select
                className={fieldStyles.control}
                value={filters.sortBy}
                onChange={(event) => {
                    onChange({
                        ...filters,
                        sortBy: event.target.value as EbookSortField,
                    });
                }}
            >
                <option value="createdAt">Date added</option>
                <option value="title">Title</option>
                <option value="fileSizeBytes">Size</option>
            </select>
            <select
                className={fieldStyles.control}
                value={filters.sortDir}
                onChange={(event) => {
                    onChange({
                        ...filters,
                        sortDir: event.target.value as SortDirection,
                    });
                }}
            >
                <option value="desc">Descending</option>
                <option value="asc">Ascending</option>
            </select>
        </div>
    );
}
