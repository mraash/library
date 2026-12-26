import {
    customFieldKey,
    type MetadataField,
    type MetadataFieldKey,
} from '@coorpus/rest-contract';
import { i18n } from '@lingui/core';
import { beforeAll, describe, expect, it } from 'vitest';

import {
    isFieldPage,
    pinnableFields,
    pinnedFields,
    togglePinnedKey,
} from '../src/features/metadata/pinned-fields';

const LOCAL_KEY = customFieldKey('3f0f7a52-6d3c-4c8e-9a53-0d5e1f1c7a11');
const GLOBAL_KEY = customFieldKey('9b1f0c84-52a7-4f0e-8b9e-2a4f6f0d3c22');

function field(
    key: MetadataFieldKey,
    overrides: Partial<MetadataField> = {},
): MetadataField {
    return {
        key,
        name: key,
        type: 'text',
        options: [],
        isCustom: false,
        isGlobal: true,
        state: 'active',
        ebookCount: 0,
        ...overrides,
    };
}

const FIELDS: readonly MetadataField[] = [
    field('authors', { type: 'list' }),
    field('description', { type: 'longText' }),
    field(LOCAL_KEY, { isCustom: true, isGlobal: false, name: 'Copyright' }),
    field(GLOBAL_KEY, { isCustom: true, name: 'Translator' }),
];

beforeAll(() => {
    i18n.loadAndActivate({ locale: 'en', messages: {} });
});

describe('pinnableFields', () => {
    it('leaves out fields that are not active', () => {
        const fields = [
            field('year', { state: 'disabled' }),
            field('isbn', { state: 'blocked' }),
            ...FIELDS,
        ];

        expect(pinnableFields(fields)).toEqual(pinnableFields(FIELDS));
    });

    it('lists local default fields with the other local ones', () => {
        const fields = [field('year', { isGlobal: false }), ...FIELDS];

        expect(pinnableFields(fields).map(({ key }) => key)).toEqual([
            'authors',
            'category',
            'status',
            GLOBAL_KEY,
            'year',
            LOCAL_KEY,
        ]);
    });

    it('follows the field list and leaves long text out', () => {
        expect(pinnableFields(FIELDS).map(({ key }) => key)).toEqual([
            'authors',
            'category',
            'status',
            GLOBAL_KEY,
            LOCAL_KEY,
        ]);
    });
});

describe('pinnedFields', () => {
    it('finds each key its field, in the order of the keys', () => {
        const pinned = pinnedFields(
            [LOCAL_KEY, 'status', 'authors'],
            pinnableFields(FIELDS),
        );

        expect(pinned.map(({ key }) => key)).toEqual([
            LOCAL_KEY,
            'status',
            'authors',
        ]);
        expect(pinned[0]?.name).toBe('Copyright');
    });

    it('leaves out a key with no field', () => {
        expect(
            pinnedFields([LOCAL_KEY, 'status'], pinnableFields([])).map(
                ({ key }) => key,
            ),
        ).toEqual(['status']);
    });
});

describe('togglePinnedKey', () => {
    it('adds a field last and takes a pinned one out', () => {
        expect(togglePinnedKey(['status'], 'authors')).toEqual([
            'status',
            'authors',
        ]);
        expect(togglePinnedKey(['status', 'authors'], 'status')).toEqual([
            'authors',
        ]);
    });
});

describe('isFieldPage', () => {
    it('knows the pages of the category and the status', () => {
        expect(isFieldPage('/categories', 'category')).toBe(true);
        expect(isFieldPage('/statuses', 'category')).toBe(false);
    });

    it('knows a custom field by its key, encoded or not', () => {
        expect(isFieldPage(`/fields/${LOCAL_KEY}`, LOCAL_KEY)).toBe(true);
        expect(
            isFieldPage(`/fields/${encodeURIComponent(LOCAL_KEY)}`, LOCAL_KEY),
        ).toBe(true);
        expect(isFieldPage('/fields', LOCAL_KEY)).toBe(false);
    });
});
