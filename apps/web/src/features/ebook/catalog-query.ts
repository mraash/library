import {
    ebookFileSortFieldSchema,
    type EbookSortField,
    ebookSortFieldSchema,
    type FilterCondition,
    filterConditionSchema,
    sortDirectionSchema,
} from '@coorpus/rest-contract';
import { z } from 'zod';

import {
    type CatalogField,
    type CatalogSort,
    DEFAULT_SORT,
    toDraftConditions,
    toFilterConditions,
} from './catalog';

/** What the catalog matches, apart from the order it shows the matches in. */
export interface CatalogFilter {
    /** Empty for no search. */
    readonly search: string;
    readonly conditions: readonly FilterCondition[];
}

export const EMPTY_FILTER: CatalogFilter = { search: '', conditions: [] };

/** What the catalog matches and how it orders the matches. */
export interface CatalogQuery extends CatalogFilter {
    readonly sort: CatalogSort;
}

const sortSchema = z.object({
    field: ebookSortFieldSchema,
    direction: sortDirectionSchema,
});

/** A sort read back from storage; the default when it is not one. */
export function parseSort(value: unknown): CatalogSort {
    const parsed = sortSchema.safeParse(value);

    return parsed.success ? parsed.data : DEFAULT_SORT;
}

/**
 * A filter read back from storage. A part that is not valid is left out,
 * and so is each condition that is not, while the valid ones are kept.
 */
export function parseFilter(value: unknown): CatalogFilter {
    if (typeof value !== 'object' || value === null) {
        return EMPTY_FILTER;
    }

    const { search, conditions } = value as Record<string, unknown>;

    return {
        search: typeof search === 'string' ? search : '',
        conditions: Array.isArray(conditions)
            ? conditions.flatMap((item: unknown) => {
                  const parsed = filterConditionSchema.safeParse(item);

                  return parsed.success ? [parsed.data] : [];
              })
            : [],
    };
}

/**
 * The query without what names a field that is gone or not active, or a value
 * the field cannot take: a condition so is left out, a sort so falls back
 * to the default. A stored query may outlive a custom field.
 */
export function applicableQuery(
    query: CatalogQuery,
    fields: readonly CatalogField[],
): CatalogQuery {
    return {
        search: query.search,
        sort: isSortable(query.sort.field, fields) ? query.sort : DEFAULT_SORT,
        conditions: toFilterConditions(
            toDraftConditions(query.conditions),
            fields,
        ),
    };
}

function isSortable(
    field: EbookSortField,
    fields: readonly CatalogField[],
): boolean {
    return (
        ebookFileSortFieldSchema.safeParse(field).success ||
        fields.some((candidate) => candidate.key === field)
    );
}
