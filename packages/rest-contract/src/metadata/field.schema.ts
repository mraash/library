import { z } from 'zod';

import { LANGUAGE_CODES } from './language-codes.js';

export const SHORT_TEXT_MAX_LENGTH = 300;
export const LONG_TEXT_MAX_LENGTH = 20000;
/** How much of a long text stands for it among a field's values. */
export const LONG_TEXT_START_LENGTH = 100;
export const CUSTOM_TEXT_MAX_LENGTH = 1000;
export const LIST_ITEM_MAX_LENGTH = 200;
export const LIST_MAX_ITEMS = 100;
export const AUTHORS_MAX_ITEMS = 50;
export const FIELD_NAME_MAX_LENGTH = 100;
const SELECT_OPTIONS_MAX_ITEMS = 100;
const YEAR_LIMIT = 9999;

/* ---------------------------------------------------------------------------
 * Field types
 * ------------------------------------------------------------------------- */

export const metadataFieldTypeSchema = z.enum([
    'text',
    'longText',
    'number',
    'date',
    'boolean',
    'select',
    'list',
]);

export type MetadataFieldType = z.infer<typeof metadataFieldTypeSchema>;

/* ---------------------------------------------------------------------------
 * Field keys: how a field is referred to in filters, sorts and edits
 * ------------------------------------------------------------------------- */

export const defaultMetadataFieldKeySchema = z.enum([
    'title',
    'authors',
    'language',
    'publisher',
    'year',
    'isbn',
    'series',
    'seriesNumber',
    'description',
    'tags',
]);

export type DefaultMetadataFieldKey = z.infer<
    typeof defaultMetadataFieldKeySchema
>;

export const CUSTOM_FIELD_KEY_PREFIX = 'custom:';

/** A custom field is referred to by its id, behind a prefix. */
export const customFieldKeySchema = z.templateLiteral([
    CUSTOM_FIELD_KEY_PREFIX,
    z.uuid(),
]);

export type CustomFieldKey = z.infer<typeof customFieldKeySchema>;

/** Any metadata field: a default one or a custom one. */
export const metadataFieldKeySchema = z.union([
    defaultMetadataFieldKeySchema,
    customFieldKeySchema,
]);

export type MetadataFieldKey = z.infer<typeof metadataFieldKeySchema>;

export function customFieldKey(id: string): CustomFieldKey {
    return `${CUSTOM_FIELD_KEY_PREFIX}${id}`;
}

/** The custom field's id, or null for a default field. */
export function customFieldIdOf(key: MetadataFieldKey): string | null {
    return key.startsWith(CUSTOM_FIELD_KEY_PREFIX)
        ? key.slice(CUSTOM_FIELD_KEY_PREFIX.length)
        : null;
}

/* ---------------------------------------------------------------------------
 * Default fields
 * ------------------------------------------------------------------------- */

export interface DefaultMetadataField {
    readonly key: DefaultMetadataFieldKey;
    readonly name: string;
    readonly type: MetadataFieldType;
}

/**
 * The fields every e-book has, in display order. The only select among them is
 * the language; its options are the languages the user has.
 */
export const DEFAULT_METADATA_FIELDS: readonly DefaultMetadataField[] = [
    { key: 'title', name: 'Title', type: 'text' },
    { key: 'authors', name: 'Authors', type: 'list' },
    { key: 'language', name: 'Language', type: 'select' },
    { key: 'publisher', name: 'Publisher', type: 'list' },
    { key: 'year', name: 'Year', type: 'number' },
    { key: 'isbn', name: 'ISBN', type: 'text' },
    { key: 'series', name: 'Series', type: 'text' },
    { key: 'seriesNumber', name: 'Series number', type: 'number' },
    { key: 'description', name: 'Description', type: 'longText' },
    { key: 'tags', name: 'Tags', type: 'list' },
];

export function defaultMetadataField(
    key: DefaultMetadataFieldKey,
): DefaultMetadataField {
    const found = DEFAULT_METADATA_FIELDS.find((field) => field.key === key);

    if (found === undefined) {
        // Every key of the enum is listed above, so this cannot happen.
        throw new Error(`Unknown default metadata field: ${key}`);
    }

    return found;
}

/* ---------------------------------------------------------------------------
 * Default field values
 * ------------------------------------------------------------------------- */

export const ebookTitleSchema = z
    .string()
    .trim()
    .min(1)
    .max(SHORT_TEXT_MAX_LENGTH);

const shortTextSchema = z.string().trim().min(1).max(SHORT_TEXT_MAX_LENGTH);

const listItemSchema = z.string().trim().min(1).max(LIST_ITEM_MAX_LENGTH);

export const authorsSchema = z.array(listItemSchema).max(AUTHORS_MAX_ITEMS);

const LANGUAGE_CODE_MESSAGE = 'Enter an ISO 639 language code';

/** ISO 639: the two-letter code where one exists, the three-letter otherwise. */
export const languageSchema = z
    .string()
    .refine((code) => LANGUAGE_CODES.includes(code), {
        message: LANGUAGE_CODE_MESSAGE,
    });

/**
 * The code of the language that any code or tag of it stands for, such as
 * "eng" or "en-US"; null when it stands for none.
 */
export function languageCodeOf(tag: string): string | null {
    try {
        const code = new Intl.Locale(tag.trim().replace(/_/g, '-')).language;

        return languageSchema.safeParse(code).success ? code : null;
    } catch {
        return null;
    }
}

/** Accepted language input: any code or tag of the language. */
export const languageInputSchema = z
    .string()
    .transform((tag) => languageCodeOf(tag) ?? tag)
    .pipe(languageSchema);

/** The names of the publishers: a book may have several. */
export const publisherSchema = z.array(shortTextSchema).max(LIST_MAX_ITEMS);

/** Negative years are BCE: a catalog of learning material holds old texts. */
export const yearSchema = z
    .int({ message: 'Enter a year as a whole number' })
    .min(-YEAR_LIMIT)
    .max(YEAR_LIMIT);

const ISBN_PATTERN = /^(\d{9}[\dX]|\d{13})$/;

/** A stored ISBN: digits only, with an optional trailing X for an ISBN-10. */
export const isbnSchema = z
    .string()
    .regex(ISBN_PATTERN, { message: 'Enter an ISBN of 10 or 13 digits' });

/** Accepted ISBN input: hyphens and spaces are dropped, x is uppercased. */
export const isbnInputSchema = z
    .string()
    .transform((value) => value.replace(/[\s-]/g, '').toUpperCase())
    .pipe(isbnSchema);

export const seriesSchema = shortTextSchema;

export const seriesNumberSchema = z.number().nonnegative();

export const descriptionSchema = z
    .string()
    .trim()
    .min(1)
    .max(LONG_TEXT_MAX_LENGTH);

export const tagsSchema = z.array(listItemSchema).max(LIST_MAX_ITEMS);

/* ---------------------------------------------------------------------------
 * Custom field values, one schema per type
 * ------------------------------------------------------------------------- */

export const customTextValueSchema = z
    .string()
    .trim()
    .min(1)
    .max(CUSTOM_TEXT_MAX_LENGTH);

export const customLongTextValueSchema = descriptionSchema;

export const customNumberValueSchema = z.number();

/** A calendar date, YYYY-MM-DD. */
export const customDateValueSchema = z.iso.date();

export const customBooleanValueSchema = z.boolean();

/** One of the field's options; the API checks which ones exist. */
export const customSelectValueSchema = listItemSchema;

export const customListValueSchema = z
    .array(listItemSchema)
    .max(LIST_MAX_ITEMS);

/* ---------------------------------------------------------------------------
 * Single values of select and list fields, and their aliases
 * ------------------------------------------------------------------------- */

const VALUE_ALIASES_MAX_ITEMS = 100;

/** One value of a select or list field. */
export function fieldItemSchema(
    key: MetadataFieldKey,
): z.ZodType<string, string> {
    switch (key) {
        case 'language':
            return languageInputSchema;
        case 'publisher':
            return shortTextSchema;
        default:
            return listItemSchema;
    }
}

/** One value of a field, as the list of its values has it, of any type. */
export function listedValueSchemaOf(
    key: MetadataFieldKey,
    type: MetadataFieldType,
): z.ZodType<string | number | boolean> {
    switch (key) {
        case 'title':
            return ebookTitleSchema;
        case 'year':
            return yearSchema;
        case 'isbn':
            return isbnInputSchema;
        case 'series':
            return seriesSchema;
        case 'seriesNumber':
            return seriesNumberSchema;
    }

    switch (type) {
        case 'text':
            return customTextValueSchema;
        case 'longText':
            return customLongTextValueSchema;
        case 'number':
            return customNumberValueSchema;
        case 'date':
            return customDateValueSchema;
        case 'boolean':
            return customBooleanValueSchema;
        case 'select':
        case 'list':
            return fieldItemSchema(key);
    }
}

/**
 * Other names of one value of a field. A default field's list may hold longer
 * items than a custom one's, so its limit is the one here.
 */
export const valueAliasesSchema = z
    .array(shortTextSchema)
    .max(VALUE_ALIASES_MAX_ITEMS);

/**
 * Whether values of the field are names it knows, which can have aliases and
 * exist with no e-book: those of a select or a list.
 */
export function hasNamedValues(type: MetadataFieldType): boolean {
    return type === 'select' || type === 'list';
}

/**
 * Whether values of the field can be edited and deleted from their list. A
 * title is the e-book's own, and each has one.
 */
export function canChangeValues(key: MetadataFieldKey): boolean {
    return key !== 'title';
}

/**
 * Whether values of the field have aliases: the named ones, except the
 * languages, as each has one code only.
 */
export function canHaveAliases(
    key: MetadataFieldKey,
    type: MetadataFieldType,
): boolean {
    return hasNamedValues(type) && key !== 'language';
}

/* ---------------------------------------------------------------------------
 * Custom field definitions
 * ------------------------------------------------------------------------- */

export const metadataFieldNameSchema = z
    .string()
    .trim()
    .min(1)
    .max(FIELD_NAME_MAX_LENGTH);

export const selectOptionsSchema = z
    .array(listItemSchema)
    .max(SELECT_OPTIONS_MAX_ITEMS)
    .refine((options) => new Set(options).size === options.length, {
        message: 'Options must be unique',
    });

/** The user's languages, by any code or tag of each; one may be given twice. */
export const languageOptionsSchema = selectOptionsSchema
    .transform((tags) => [
        ...new Set(tags.map((tag) => languageCodeOf(tag) ?? tag)),
    ])
    .refine((codes) => codes.every((code) => LANGUAGE_CODES.includes(code)), {
        message: LANGUAGE_CODE_MESSAGE,
    });
