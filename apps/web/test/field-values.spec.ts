import type { Ebook, MetadataField } from '@coorpus/rest-contract';
import { describe, expect, it } from 'vitest';

import {
    hasFieldValue,
    isFieldShownOn,
} from '../src/features/metadata/field-values';

const FIELD_ID = '6f1d2c3b-4a5e-4f60-8a7b-9c0d1e2f3a4b';

const LOCAL_FIELD: MetadataField = {
    key: `custom:${FIELD_ID}`,
    name: 'Course',
    type: 'text',
    options: [],
    isCustom: true,
    isGlobal: false,
    ebookCount: 1,
};

const GLOBAL_FIELD: MetadataField = { ...LOCAL_FIELD, isGlobal: true };

function ebookWith(customFields: Ebook['customFields']): Ebook {
    return { customFields } as Ebook;
}

const EMPTY_EBOOK = ebookWith([]);
const FILLED_EBOOK = ebookWith([
    { fieldId: FIELD_ID, type: 'text', value: 'Algebra' },
]);

describe('isFieldShownOn', () => {
    it('shows a global field on every book', () => {
        expect(isFieldShownOn(GLOBAL_FIELD, EMPTY_EBOOK)).toBe(true);
        expect(isFieldShownOn(GLOBAL_FIELD, FILLED_EBOOK)).toBe(true);
    });

    it('shows a local field only on a book with a value in it', () => {
        expect(isFieldShownOn(LOCAL_FIELD, EMPTY_EBOOK)).toBe(false);
        expect(isFieldShownOn(LOCAL_FIELD, FILLED_EBOOK)).toBe(true);
    });

    it('shows only global fields on a book not created yet', () => {
        expect(isFieldShownOn(GLOBAL_FIELD, null)).toBe(true);
        expect(isFieldShownOn(LOCAL_FIELD, null)).toBe(false);
    });
});

describe('hasFieldValue', () => {
    const LISTING_EBOOK = ebookWith([
        { fieldId: FIELD_ID, type: 'list', value: ['Algebra', 'Logic'] },
    ]);

    it('finds the value itself, telling upper and lower case apart', () => {
        expect(hasFieldValue(FILLED_EBOOK, LOCAL_FIELD.key, 'Algebra')).toBe(
            true,
        );
        expect(hasFieldValue(FILLED_EBOOK, LOCAL_FIELD.key, 'algebra')).toBe(
            false,
        );
    });

    it('finds an item of a list', () => {
        expect(hasFieldValue(LISTING_EBOOK, LOCAL_FIELD.key, 'Logic')).toBe(
            true,
        );
        expect(hasFieldValue(LISTING_EBOOK, LOCAL_FIELD.key, 'logic')).toBe(
            false,
        );
    });

    it('finds nothing on a book without a value', () => {
        expect(hasFieldValue(EMPTY_EBOOK, LOCAL_FIELD.key, 'Algebra')).toBe(
            false,
        );
    });
});
