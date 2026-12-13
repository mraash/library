import { type CatalogSort, DEFAULT_SORT } from './catalog';
import {
    type CatalogFilter,
    EMPTY_FILTER,
    parseFilter,
    parseSort,
} from './catalog-query';

const SORT_STORAGE_KEY = 'coorpus.catalog-sort';
const FILTER_STORAGE_KEY = 'coorpus.catalog-filter';

/*
 * The catalog keeps its query through a reload without putting it in the
 * URL. The sort is a lasting choice, kept on this device like the view;
 * the search and filter are a passing question, kept only in this tab.
 * Every access is guarded: storage throws in a browser that blocks site
 * data, and what it holds may not parse.
 */

export function readStoredSort(): CatalogSort {
    try {
        return parseSort(readJson(localStorage, SORT_STORAGE_KEY));
    } catch {
        return DEFAULT_SORT;
    }
}

export function storeSort(sort: CatalogSort): void {
    try {
        localStorage.setItem(SORT_STORAGE_KEY, JSON.stringify(sort));
    } catch {
        // Without storage the catalog opens in the default sort next time.
    }
}

export function readStoredFilter(): CatalogFilter {
    try {
        return parseFilter(readJson(sessionStorage, FILTER_STORAGE_KEY));
    } catch {
        return EMPTY_FILTER;
    }
}

export function storeFilter(filter: CatalogFilter): void {
    try {
        sessionStorage.setItem(FILTER_STORAGE_KEY, JSON.stringify(filter));
    } catch {
        // Without storage the catalog opens unfiltered after a reload.
    }
}

/** Null when nothing is stored; throws when what is stored is not JSON. */
function readJson(storage: Storage, key: string): unknown {
    const text = storage.getItem(key);

    return text === null ? null : JSON.parse(text);
}
