import {
    type Ebook,
    LONG_TEXT_START_LENGTH,
    type MetadataField,
    type MetadataFieldValue,
} from '@coorpus/rest-contract';
import { i18n } from '@lingui/core';
import { beforeAll, describe, expect, it } from 'vitest';

import {
    formatListedValue,
    hasFieldValue,
    isCountedIn,
    isFieldShownOn,
    isListedWhole,
    parseListedDraft,
} from '../src/features/metadata/field-values';

const FIELD_ID = '6f1d2c3b-4a5e-4f60-8a7b-9c0d1e2f3a4b';

const LOCAL_FIELD: MetadataField = {
    key: `custom:${FIELD_ID}`,
    name: 'Course',
    type: 'text',
    options: [],
    isCustom: true,
    isGlobal: false,
    state: 'active',
    ebookCount: 1,
};

const GLOBAL_FIELD: MetadataField = { ...LOCAL_FIELD, isGlobal: true };

function ebookWith(customFields: Ebook['customFields']): Ebook {
    return { customFields } as Ebook;
}

/** A value of the field's list. */
function named(
    value: string,
    ...aliases: string[]
): Pick<MetadataFieldValue, 'value' | 'aliases'> {
    return { value, aliases };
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

    it('shows a disabled or blocked field on no book, even a filled one', () => {
        for (const state of ['disabled', 'blocked'] as const) {
            const field: MetadataField = { ...GLOBAL_FIELD, state };

            expect(isFieldShownOn(field, FILLED_EBOOK)).toBe(false);
            expect(isFieldShownOn(field, null)).toBe(false);
        }
    });

    it('shows only global fields on a book not created yet', () => {
        expect(isFieldShownOn(GLOBAL_FIELD, null)).toBe(true);
        expect(isFieldShownOn(LOCAL_FIELD, null)).toBe(false);
    });
});

describe('the listed values of a long text', () => {
    const LONG_FIELD: MetadataField = { ...LOCAL_FIELD, type: 'longText' };
    const start = '𝔸'.repeat(LONG_TEXT_START_LENGTH);

    it('are cut with an ellipsis only where the text goes on', () => {
        expect(formatListedValue(LONG_FIELD, start)).toBe(start);
        expect(formatListedValue(LONG_FIELD, `${start}b`)).toBe(`${start}…`);
        expect(formatListedValue(LOCAL_FIELD, `${start}b`)).toBe(`${start}b`);
    });

    it('count the books whose text starts so', () => {
        const ebook = ebookWith([
            { fieldId: FIELD_ID, type: 'longText', value: 'Algebra and logic' },
        ]);

        expect(isCountedIn(ebook, LONG_FIELD, named('Algebra'))).toBe(true);
        expect(isCountedIn(ebook, LONG_FIELD, named('logic'))).toBe(false);
        expect(isCountedIn(ebook, LOCAL_FIELD, named('Algebra'))).toBe(false);
        expect(isCountedIn(EMPTY_EBOOK, LONG_FIELD, named('Algebra'))).toBe(
            false,
        );
    });
});

describe('the listed values of a list', () => {
    const LIST_FIELD: MetadataField = { ...LOCAL_FIELD, type: 'list' };
    const ebook = ebookWith([
        { fieldId: FIELD_ID, type: 'list', value: ['Logic', 'J. Pelikan'] },
    ]);

    it('count the books that hold an alias of the value', () => {
        expect(
            isCountedIn(
                ebook,
                LIST_FIELD,
                named('Jaroslav Pelikan', 'j. pelikan'),
            ),
        ).toBe(true);
        expect(isCountedIn(ebook, LIST_FIELD, named('Jaroslav Pelikan'))).toBe(
            false,
        );
        expect(
            isCountedIn(EMPTY_EBOOK, LIST_FIELD, named('Logic', 'Logics')),
        ).toBe(false);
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

describe('editing a listed value', () => {
    beforeAll(() => {
        i18n.loadAndActivate({ locale: 'en', messages: {} });
    });

    it('reads the draft as the type of the field', () => {
        const year = { key: 'year', type: 'number' } as const;

        expect(parseListedDraft(year, ' 2001 ')).toEqual({
            ok: true,
            value: 2001,
        });
        expect(parseListedDraft(year, '')).toMatchObject({ ok: false });
        expect(parseListedDraft(year, '2000.5')).toMatchObject({ ok: false });
        expect(
            parseListedDraft({ key: 'isbn', type: 'text' }, '0-306-40615-2'),
        ).toEqual({ ok: true, value: '0306406152' });
    });

    it('needs a long text whole', () => {
        const start = '𝔸'.repeat(LONG_TEXT_START_LENGTH);

        expect(isListedWhole({ type: 'longText' }, start)).toBe(true);
        expect(isListedWhole({ type: 'longText' }, `${start}b`)).toBe(false);
        expect(isListedWhole({ type: 'text' }, `${start}b`)).toBe(true);
    });
});
