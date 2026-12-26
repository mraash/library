import {
    type EbookFieldValue,
    type MetadataField as StoredMetadataField,
    MetadataFieldType as StoredFieldType,
} from '@coorpus/prisma-client';
import {
    customBooleanValueSchema,
    customDateValueSchema,
    type CustomFieldValue,
    customListValueSchema,
    customLongTextValueSchema,
    customNumberValueSchema,
    customSelectValueSchema,
    customTextValueSchema,
    type MetadataFieldType,
} from '@coorpus/rest-contract';
import { BadRequestException } from '@nestjs/common';
import type { z } from 'zod';

import { uniqueItems } from './list-items';

/** A custom field, with the aliases of its values. */
export interface CustomField extends StoredMetadataField {
    readonly aliases: readonly string[];
}

/** A value of any custom field type, as it travels on the wire. */
export type CustomValue = string | number | boolean | readonly string[];

/** The value columns of an EbookFieldValue row. */
export interface ValueColumns {
    readonly textValue: string | null;
    readonly numberValue: number | null;
    readonly dateValue: Date | null;
    readonly booleanValue: boolean | null;
    readonly listValue: string[];
}

const EMPTY_COLUMNS: ValueColumns = {
    textValue: null,
    numberValue: null,
    dateValue: null,
    booleanValue: null,
    listValue: [],
};

interface TypeInfo {
    readonly wire: MetadataFieldType;
    readonly stored: StoredFieldType;
    readonly valueSchema: z.ZodType<CustomValue>;
}

const TYPES: readonly TypeInfo[] = [
    {
        wire: 'text',
        stored: StoredFieldType.TEXT,
        valueSchema: customTextValueSchema,
    },
    {
        wire: 'longText',
        stored: StoredFieldType.LONG_TEXT,
        valueSchema: customLongTextValueSchema,
    },
    {
        wire: 'number',
        stored: StoredFieldType.NUMBER,
        valueSchema: customNumberValueSchema,
    },
    {
        wire: 'date',
        stored: StoredFieldType.DATE,
        valueSchema: customDateValueSchema,
    },
    {
        wire: 'boolean',
        stored: StoredFieldType.BOOLEAN,
        valueSchema: customBooleanValueSchema,
    },
    {
        wire: 'select',
        stored: StoredFieldType.SELECT,
        valueSchema: customSelectValueSchema,
    },
    {
        wire: 'list',
        stored: StoredFieldType.LIST,
        valueSchema: customListValueSchema,
    },
];

function typeInfoForStored(stored: StoredFieldType): TypeInfo {
    const found = TYPES.find((info) => info.stored === stored);

    if (found === undefined) {
        // Every value of the enum is listed above, so this cannot happen.
        throw new Error(`Unknown stored field type: ${stored}`);
    }

    return found;
}

function typeInfoForWire(wire: MetadataFieldType): TypeInfo {
    const found = TYPES.find((info) => info.wire === wire);

    if (found === undefined) {
        // Every value of the wire enum is listed above, so this cannot happen.
        throw new Error(`Unknown field type: ${wire}`);
    }

    return found;
}

export function toWireFieldType(stored: StoredFieldType): MetadataFieldType {
    return typeInfoForStored(stored).wire;
}

export function toStoredFieldType(wire: MetadataFieldType): StoredFieldType {
    return typeInfoForWire(wire).stored;
}

/**
 * The value normalised as a field of the type stores it, or null when it does
 * not suit the type.
 */
export function parseTypedValue(
    type: StoredFieldType,
    value: unknown,
): CustomValue | null {
    const result = typeInfoForStored(type).valueSchema.safeParse(value);

    if (!result.success) {
        return null;
    }

    return Array.isArray(result.data) ? uniqueItems(result.data) : result.data;
}

/**
 * Checks a value against a custom field: its type, and for a select field
 * its options and their aliases. Returns the value normalised as the field
 * stores it.
 */
export function parseCustomValue(
    field: CustomField,
    value: unknown,
): CustomValue {
    const parsed = parseTypedValue(field.type, value);

    if (parsed === null) {
        throw new BadRequestException(
            `The value does not suit the field "${field.name}"`,
        );
    }

    if (
        field.type === StoredFieldType.SELECT &&
        !field.options.includes(parsed as string) &&
        !field.aliases.includes(parsed as string)
    ) {
        throw new BadRequestException(
            `"${String(parsed)}" is not an option of the field "${field.name}"`,
        );
    }

    return parsed;
}

/**
 * Whether a parsed value means "no value": an empty list. Such a value is
 * never stored; a row exists only while the field has a value.
 */
export function isEmptyValue(value: CustomValue): boolean {
    return Array.isArray(value) && value.length === 0;
}

/** The row columns for a value; only the column of the field's type is set. */
export function toValueColumns(
    type: StoredFieldType,
    value: CustomValue,
): ValueColumns {
    switch (type) {
        case StoredFieldType.TEXT:
        case StoredFieldType.LONG_TEXT:
        case StoredFieldType.SELECT:
            return { ...EMPTY_COLUMNS, textValue: value as string };
        case StoredFieldType.NUMBER:
            return { ...EMPTY_COLUMNS, numberValue: value as number };
        case StoredFieldType.DATE:
            return {
                ...EMPTY_COLUMNS,
                dateValue: new Date(`${value as string}T00:00:00.000Z`),
            };
        case StoredFieldType.BOOLEAN:
            return { ...EMPTY_COLUMNS, booleanValue: value as boolean };
        case StoredFieldType.LIST:
            return { ...EMPTY_COLUMNS, listValue: [...(value as string[])] };
    }
}

/** The value a row holds, read from the column of the field's type. */
export function fromValueColumns(
    type: StoredFieldType,
    row: ValueColumns,
): CustomValue {
    switch (type) {
        case StoredFieldType.TEXT:
        case StoredFieldType.LONG_TEXT:
        case StoredFieldType.SELECT:
            return requireColumn(row.textValue, type);
        case StoredFieldType.NUMBER:
            return requireColumn(row.numberValue, type);
        case StoredFieldType.DATE:
            return toIsoDate(requireColumn(row.dateValue, type));
        case StoredFieldType.BOOLEAN:
            return requireColumn(row.booleanValue, type);
        case StoredFieldType.LIST:
            return row.listValue;
    }
}

export function toWireFieldValue(
    field: StoredMetadataField,
    row: EbookFieldValue,
): CustomFieldValue {
    const value = fromValueColumns(field.type, row);

    // The pair is built from the same type, so the cast only restates it.
    return {
        fieldId: field.id,
        type: toWireFieldType(field.type),
        value,
    } as CustomFieldValue;
}

export function toIsoDate(date: Date): string {
    return date.toISOString().slice(0, 'YYYY-MM-DD'.length);
}

function requireColumn<T>(value: T | null, type: StoredFieldType): T {
    if (value === null) {
        throw new Error(`A ${type} field value has no value in its column`);
    }

    return value;
}

const TRUE_TEXTS: readonly string[] = ['true', 'yes', '1'];
const FALSE_TEXTS: readonly string[] = ['false', 'no', '0'];

/**
 * A value as a file holds it, as text, read for a field of this type; the
 * result still has to pass parseCustomValue. Lists are comma-separated.
 */
export function fromFileText(type: StoredFieldType, text: string): unknown {
    switch (type) {
        case StoredFieldType.TEXT:
        case StoredFieldType.LONG_TEXT:
        case StoredFieldType.SELECT:
            return text;
        case StoredFieldType.NUMBER:
            return text.trim() === '' ? null : Number(text);
        case StoredFieldType.DATE:
            return text.trim().slice(0, 'YYYY-MM-DD'.length);
        case StoredFieldType.BOOLEAN: {
            const lowered = text.trim().toLowerCase();

            return TRUE_TEXTS.includes(lowered)
                ? true
                : FALSE_TEXTS.includes(lowered)
                  ? false
                  : null;
        }
        case StoredFieldType.LIST:
            return text
                .split(',')
                .map((item) => item.trim())
                .filter((item) => item !== '');
    }
}

/** A value as text for a file, which only holds text. */
export function toFileText(value: CustomValue): string {
    return Array.isArray(value) ? value.join(', ') : String(value);
}
