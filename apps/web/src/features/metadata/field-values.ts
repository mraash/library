import {
    customFieldIdOf,
    defaultMetadataFieldKeySchema,
    type Ebook,
    type ListedValue,
    listedValueSchemaOf,
    LONG_TEXT_START_LENGTH,
    type MetadataField,
    type MetadataFieldKey,
    type MetadataFieldType,
    type MetadataFieldValue,
    type OrganizationFieldKey,
} from '@coorpus/rest-contract';
import { i18n, type MessageDescriptor } from '@lingui/core';
import { msg, t } from '@lingui/core/macro';

import { localizeMessage } from '../../lib/validation';

/** What a field holds on the wire. */
export type FieldValue = string | number | boolean | readonly string[];

/** A value as an input holds it: text for one value, items for a list. */
export type DraftValue = string | readonly string[];

/** The part of a field the value inputs and helpers need. */
export interface FieldShape {
    /**
     * A metadata field, an organization field, or the e-book's format where
     * a filter needs it.
     */
    readonly key: MetadataFieldKey | OrganizationFieldKey | 'format';
    readonly type: MetadataFieldType;
    readonly options: readonly string[];
    /** How a select's options read where they are ids; absent, as themselves. */
    readonly optionLabels?: ReadonlyMap<string, string> | undefined;
}

export type ParsedDraft =
    | { readonly ok: true; readonly value: FieldValue | null }
    | { readonly ok: false; readonly message: string };

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function emptyDraft(type: MetadataFieldType): DraftValue {
    return type === 'list' ? [] : '';
}

/** A stored value as an input shows it. */
export function toDraft(
    type: MetadataFieldType,
    value: FieldValue | null,
): DraftValue {
    if (value === null) {
        return emptyDraft(type);
    }

    return typeof value === 'object' ? value : String(value);
}

/**
 * Reads what an input holds as a value of the type; null when it is empty.
 * An empty list is null too.
 */
export function parseDraft(
    type: MetadataFieldType,
    draft: DraftValue,
): ParsedDraft {
    if (typeof draft !== 'string') {
        return { ok: true, value: draft.length === 0 ? null : draft };
    }

    const text = draft.trim();

    if (text === '') {
        return { ok: true, value: null };
    }

    switch (type) {
        case 'text':
        case 'longText':
        case 'select':
            return { ok: true, value: text };
        case 'number': {
            const number = Number(text);

            return Number.isFinite(number)
                ? { ok: true, value: number }
                : {
                      ok: false,
                      message: t({
                          id: 'validation.notANumber',
                          message: 'Enter a number',
                      }),
                  };
        }
        case 'date':
            return DATE_PATTERN.test(text)
                ? { ok: true, value: text }
                : {
                      ok: false,
                      message: t({
                          id: 'validation.notADate',
                          message: 'Enter a date',
                      }),
                  };
        case 'boolean':
            return { ok: true, value: text === 'true' };
        case 'list':
            return { ok: true, value: [text] };
    }
}

export type ParsedListedDraft =
    | { readonly ok: true; readonly value: ListedValue }
    | { readonly ok: false; readonly message: string };

/** Reads what an input holds as one value of the field, which it has to suit. */
export function parseListedDraft(
    field: Pick<MetadataField, 'key' | 'type'>,
    draft: DraftValue,
): ParsedListedDraft {
    const parsed = parseDraft(field.type, draft);

    if (!parsed.ok) {
        return parsed;
    }

    // With no value the schema would complain about its type.
    if (parsed.value === null) {
        return {
            ok: false,
            message: t({ id: 'validation.required', message: 'Required' }),
        };
    }

    const result = listedValueSchemaOf(field.key, field.type).safeParse(
        parsed.value,
    );

    return result.success
        ? { ok: true, value: result.data }
        : {
              ok: false,
              message: localizeMessage(result.error.issues[0]?.message ?? ''),
          };
}

/** Whether the list has the value whole: a long text may be cut there. */
export function isListedWhole(
    field: Pick<MetadataField, 'type'>,
    value: ListedValue,
): boolean {
    return (
        field.type !== 'longText' ||
        Array.from(String(value)).length <= LONG_TEXT_START_LENGTH
    );
}

/** A value of the field on the e-book; null when it has none. */
export function ebookFieldValue(
    ebook: Ebook,
    key: MetadataFieldKey,
): FieldValue | null {
    const customId = customFieldIdOf(key);

    if (customId !== null) {
        return (
            ebook.customFields.find((field) => field.fieldId === customId)
                ?.value ?? null
        );
    }

    const value = ebook[defaultMetadataFieldKeySchema.parse(key)];

    return typeof value === 'object' && value?.length === 0 ? null : value;
}

/**
 * Whether the e-book has exactly this value in the field, or in its list.
 * Unlike the API's filters, it tells upper and lower case apart, as the list
 * of a field's values does.
 */
export function hasFieldValue(
    ebook: Ebook,
    key: MetadataFieldKey,
    value: string | number | boolean,
): boolean {
    const held = ebookFieldValue(ebook, key);

    return typeof held === 'object' && held !== null
        ? held.some((item) => item === value)
        : held === value;
}

/**
 * Whether the e-book's page and form show the field: one that is not active
 * never, a global one always, a local one only when the e-book has a value in
 * it. Null is a new e-book.
 */
export function isFieldShownOn(
    field: MetadataField,
    ebook: Ebook | null,
): boolean {
    return (
        field.state === 'active' &&
        (field.isGlobal ||
            (ebook !== null && ebookFieldValue(ebook, field.key) !== null))
    );
}

/**
 * Whether the e-book is among those a value of the field's list counts: a
 * long text is listed by its start, any other value as it is, or under one of
 * its aliases, in any letter case.
 */
export function isCountedIn(
    ebook: Ebook,
    field: Pick<MetadataField, 'key' | 'type'>,
    { value, aliases }: Pick<MetadataFieldValue, 'value' | 'aliases'>,
): boolean {
    const held = ebookFieldValue(ebook, field.key);

    if (field.type === 'longText') {
        return typeof held === 'string' && held.startsWith(String(value));
    }

    if (hasFieldValue(ebook, field.key, value)) {
        return true;
    }

    const names = new Set(aliases.map((alias) => alias.toLowerCase()));
    const items = typeof held === 'object' && held !== null ? held : [held];

    return items.some(
        (item) => typeof item === 'string' && names.has(item.toLowerCase()),
    );
}

/** The value the most e-books have; the first of them, if there are several. */
export function mostUsedValue(items: readonly MetadataFieldValue[]): string {
    const most = Math.max(...items.map((item) => item.ebookCount));
    const found = items.find((item) => item.ebookCount === most);

    return found === undefined ? '' : String(found.value);
}

/** A value of the field's list as text; a long text is cut with an ellipsis. */
export function formatListedValue(
    field: Pick<MetadataField, 'key' | 'type'>,
    value: string | number | boolean,
): string {
    const text = formatFieldValue(field, value);
    // By character, as the API counts them, not by UTF-16 unit.
    const characters = Array.from(text);

    return field.type === 'longText' &&
        characters.length > LONG_TEXT_START_LENGTH
        ? `${characters.slice(0, LONG_TEXT_START_LENGTH).join('').trimEnd()}…`
        : text;
}

/** A value as text for reading. */
export function formatFieldValue(
    field: Pick<MetadataField, 'key' | 'type'>,
    value: FieldValue,
): string {
    if (typeof value === 'object') {
        return value.join(', ');
    }

    if (typeof value === 'boolean') {
        return value
            ? t({ id: 'common.yes', message: 'Yes' })
            : t({ id: 'common.no', message: 'No' });
    }

    if (field.key === 'year' && typeof value === 'number') {
        return formatYear(value);
    }

    return String(value);
}

/** A negative year is before the common era. */
export function formatYear(year: number): string {
    const yearsBefore = String(-year);

    return year < 0
        ? t({ id: 'year.beforeCommonEra', message: `${yearsBefore} BCE` })
        : String(year);
}

const FIELD_TYPE_NAMES: Readonly<Record<MetadataFieldType, MessageDescriptor>> =
    {
        text: msg({ id: 'fieldType.text', message: 'Text' }),
        longText: msg({ id: 'fieldType.longText', message: 'Long text' }),
        number: msg({ id: 'fieldType.number', message: 'Number' }),
        date: msg({ id: 'fieldType.date', message: 'Date' }),
        boolean: msg({ id: 'fieldType.boolean', message: 'Yes/no' }),
        select: msg({ id: 'fieldType.select', message: 'Select' }),
        list: msg({ id: 'fieldType.list', message: 'List' }),
    };

export function fieldTypeName(type: MetadataFieldType): string {
    return i18n._(FIELD_TYPE_NAMES[type]);
}
