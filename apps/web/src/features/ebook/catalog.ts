import { ebookFormatSchema } from '@coorpus/rest-contract';

import type { SegmentedOption } from '../../ui/Segmented';
import type {
    EbookFormatFilter,
    EbookSortField,
    SortDirection,
} from './ebook.api';

export type CatalogView = 'grid' | 'list' | 'tree';

/** The tree view needs categories, which do not exist yet. */
export const VIEW_OPTIONS: readonly SegmentedOption<CatalogView>[] = [
    { value: 'grid', label: 'Grid', icon: 'grid_view' },
    { value: 'list', label: 'List', icon: 'view_list' },
    { value: 'tree', label: 'Tree', icon: 'account_tree', unavailable: true },
];

/** The sort fields the design offers that the API can already sort by. */
export type CatalogSortField = Extract<EbookSortField, 'title' | 'createdAt'>;

export interface CatalogSort {
    readonly field: CatalogSortField;
    readonly direction: SortDirection;
}

/** A filter condition; the format is the only field that can be filtered on. */
export interface FormatCondition {
    readonly format: EbookFormatFilter;
}

export const DEFAULT_SORT: CatalogSort = {
    field: 'createdAt',
    direction: 'desc',
};

/** What Add condition starts a new condition at. */
export const NEW_CONDITION: FormatCondition = { format: 'pdf' };

export const EBOOK_FORMATS: readonly EbookFormatFilter[] =
    ebookFormatSchema.options;

/** A file input's `accept` for the formats the API takes. */
export const EBOOK_FILE_ACCEPT = EBOOK_FORMATS.map(
    (format) => `.${format}`,
).join(',');

/** The API refuses to bundle more e-books than this into one download. */
export const MAX_DOWNLOAD_MANY = 50;
