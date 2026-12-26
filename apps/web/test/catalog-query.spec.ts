import type { MetadataField } from '@coorpus/rest-contract';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
    type CatalogField,
    type CatalogSort,
    DEFAULT_SORT,
} from '../src/features/ebook/catalog';
import {
    applicableQuery,
    type CatalogFilter,
    type CatalogQuery,
    EMPTY_FILTER,
    parseFilter,
    parseSort,
} from '../src/features/ebook/catalog-query';
import {
    readStoredFilter,
    readStoredSort,
    storeFilter,
    storeSort,
} from '../src/features/ebook/catalog-query.storage';

const CUSTOM_KEY = 'custom:6f1d2c3b-4a5e-4f60-8a7b-9c0d1e2f3a4b';
const GONE_KEY = 'custom:0a1b2c3d-4e5f-4061-8273-94a5b6c7d8e9';

const TITLE_FIELD: MetadataField = {
    key: 'title',
    name: 'Title',
    type: 'text',
    options: [],
    isCustom: false,
    isGlobal: true,
    state: 'active',
    ebookCount: 0,
};

const CUSTOM_FIELD: MetadataField = {
    key: CUSTOM_KEY,
    name: 'Course',
    type: 'number',
    options: [],
    isCustom: true,
    isGlobal: false,
    state: 'active',
    ebookCount: 0,
};

const FIELDS: readonly CatalogField[] = [TITLE_FIELD, CUSTOM_FIELD];

const SORT: CatalogSort = { field: 'title', direction: 'asc' };

const FILTER: CatalogFilter = {
    search: 'Boethius',
    conditions: [{ field: 'title', operator: 'contains', value: 'philosophy' }],
};

const QUERY: CatalogQuery = { ...FILTER, sort: SORT };

describe('reading a stored query', () => {
    it('falls back to the default sort for anything but a sort', () => {
        expect(parseSort(null)).toEqual(DEFAULT_SORT);
        expect(parseSort({ field: 'shoeSize', direction: 'asc' })).toEqual(
            DEFAULT_SORT,
        );
        expect(parseSort({ field: 'title', direction: 'sideways' })).toEqual(
            DEFAULT_SORT,
        );
    });

    it('keeps the valid conditions of a filter and leaves out the rest', () => {
        expect(
            parseFilter({
                search: 42,
                conditions: [
                    { field: 'title', operator: 'contains', value: 'a' },
                    { field: 'title', operator: 'resembles', value: 'b' },
                    'not a condition',
                ],
            }),
        ).toEqual({
            search: '',
            conditions: [{ field: 'title', operator: 'contains', value: 'a' }],
        });
    });

    it('reads anything but an object as no filter', () => {
        expect(parseFilter(null)).toEqual(EMPTY_FILTER);
        expect(parseFilter('filter')).toEqual(EMPTY_FILTER);
    });
});

describe('applicable query', () => {
    it('keeps what names existing fields', () => {
        const query: CatalogQuery = {
            ...QUERY,
            sort: { field: CUSTOM_KEY, direction: 'desc' },
            conditions: [
                ...QUERY.conditions,
                { field: CUSTOM_KEY, operator: 'greaterThan', value: 2 },
                { field: 'format', operator: 'is', value: 'pdf' },
            ],
        };

        expect(applicableQuery(query, FIELDS)).toEqual(query);
    });

    it('drops what names a field that no longer exists', () => {
        expect(
            applicableQuery(
                {
                    ...QUERY,
                    sort: { field: GONE_KEY, direction: 'asc' },
                    conditions: [
                        ...QUERY.conditions,
                        { field: GONE_KEY, operator: 'is', value: 'x' },
                    ],
                },
                FIELDS,
            ),
        ).toEqual({ ...QUERY, sort: DEFAULT_SORT });
    });
});

describe('catalog query storage', () => {
    beforeEach(() => {
        localStorage.clear();
        sessionStorage.clear();
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('opens with the default sort and no filter when nothing is stored', () => {
        expect(readStoredSort()).toEqual(DEFAULT_SORT);
        expect(readStoredFilter()).toEqual(EMPTY_FILTER);
    });

    it('keeps the sort on the device and the filter in the tab', () => {
        storeSort(SORT);
        storeFilter(FILTER);

        expect(readStoredSort()).toEqual(SORT);
        expect(readStoredFilter()).toEqual(FILTER);
        expect(localStorage.getItem('coorpus.catalog-filter')).toBeNull();
        expect(sessionStorage.getItem('coorpus.catalog-sort')).toBeNull();
    });

    it('reads what is not JSON as nothing stored', () => {
        localStorage.setItem('coorpus.catalog-sort', '{broken');
        sessionStorage.setItem('coorpus.catalog-filter', '{broken');

        expect(readStoredSort()).toEqual(DEFAULT_SORT);
        expect(readStoredFilter()).toEqual(EMPTY_FILTER);
    });

    it('works on without storage in a browser that blocks it', () => {
        vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
            throw new Error('Storage is blocked');
        });
        vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
            throw new Error('Storage is blocked');
        });

        expect(() => {
            storeSort(SORT);
            storeFilter(FILTER);
        }).not.toThrow();
        expect(readStoredSort()).toEqual(DEFAULT_SORT);
        expect(readStoredFilter()).toEqual(EMPTY_FILTER);
    });
});
