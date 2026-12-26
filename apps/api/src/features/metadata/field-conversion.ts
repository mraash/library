import {
    type MetadataField as StoredMetadataField,
    MetadataFieldType as StoredFieldType,
    type Prisma,
} from '@coorpus/prisma-client';
import {
    canHaveAliases,
    type CustomFieldKey,
    customFieldKey,
    type MetadataFieldType,
    NOT_CONVERTIBLE_MESSAGE,
    SELECT_NEEDS_OPTION_MESSAGE,
    selectOptionsSchema,
    TYPE_WITHOUT_ALIASES_MESSAGE,
} from '@coorpus/rest-contract';
import { BadRequestException, ConflictException } from '@nestjs/common';

import {
    type CustomValue,
    fromFileText,
    fromValueColumns,
    isEmptyValue,
    parseTypedValue,
    toFileText,
    toStoredFieldType,
    toValueColumns,
} from './custom-field-values';
import { type ValueAlias, valueNamed } from './value-aliases';

/** A decimal number, as a person or String() writes it. */
const NUMBER_PATTERN = /^-?\d+(\.\d+)?(e[+-]?\d+)?$/i;

/**
 * The value as a field of the other type holds it, or null when it cannot be
 * held there without losing a part of it. A text becomes a list at its commas,
 * as a list read from a file does.
 */
export function convertValue(
    from: StoredFieldType,
    to: StoredFieldType,
    value: CustomValue,
): CustomValue | null {
    const candidate = conversionCandidate(from, to, value);
    const converted =
        candidate === null ? null : parseTypedValue(to, candidate);

    return converted === null || isEmptyValue(converted) ? null : converted;
}

/** What the value would be; not yet checked to suit the type. */
function conversionCandidate(
    from: StoredFieldType,
    to: StoredFieldType,
    value: CustomValue,
): unknown {
    if (from === to) {
        return value;
    }

    if (
        typeof value === 'object' &&
        value.length !== 1 &&
        to !== StoredFieldType.TEXT &&
        to !== StoredFieldType.LONG_TEXT
    ) {
        return null;
    }

    const text = toFileText(value).trim();

    switch (to) {
        case StoredFieldType.LONG_TEXT:
            return text;
        case StoredFieldType.TEXT:
        case StoredFieldType.SELECT:
            return hasLineBreak(text) ? null : text;
        case StoredFieldType.LIST:
            if (hasLineBreak(text)) {
                return null;
            }

            // An option is one item, whatever is in it.
            return from === StoredFieldType.SELECT
                ? [text]
                : fromFileText(to, text);
        case StoredFieldType.NUMBER:
            return NUMBER_PATTERN.test(text) ? Number(text) : null;
        case StoredFieldType.DATE:
            return text;
        case StoredFieldType.BOOLEAN:
            return fromFileText(to, text);
    }
}

function hasLineBreak(text: string): boolean {
    return /[\r\n]/.test(text);
}

/**
 * Converts the field's values on every e-book to the type; refuses, changing
 * nothing, when there is one the type cannot hold, or when the field's values
 * have aliases and the type has none. Returns the options the field gets: for
 * a select, the given ones and every value it holds.
 */
export async function convertFieldValues(
    tx: Prisma.TransactionClient,
    field: StoredMetadataField,
    type: MetadataFieldType,
    givenOptions: readonly string[],
): Promise<string[]> {
    const key: CustomFieldKey = customFieldKey(field.id);
    const storedType = toStoredFieldType(type);
    const aliases = await tx.fieldValueAlias.findMany({
        where: { userId: field.userId, fieldKey: key },
    });

    if (aliases.length > 0 && !canHaveAliases(key, type)) {
        throw new ConflictException(TYPE_WITHOUT_ALIASES_MESSAGE);
    }

    const rows = await tx.ebookFieldValue.findMany({
        where: { fieldId: field.id },
    });
    const converted = rows.map((row) => {
        const value = convertValue(
            field.type,
            storedType,
            fromValueColumns(field.type, row),
        );

        if (value === null) {
            throw new ConflictException(NOT_CONVERTIBLE_MESSAGE);
        }

        return { ebookId: row.ebookId, value };
    });
    const options =
        storedType === StoredFieldType.SELECT
            ? selectOptions(
                  key,
                  givenOptions,
                  converted.map((row) => String(row.value)),
                  aliases,
              )
            : [];

    for (const { ebookId, value } of converted) {
        await tx.ebookFieldValue.update({
            where: { ebookId_fieldId: { ebookId, fieldId: field.id } },
            data: toValueColumns(storedType, value),
        });
    }

    return options;
}

function selectOptions(
    key: CustomFieldKey,
    given: readonly string[],
    held: readonly string[],
    aliases: readonly ValueAlias[],
): string[] {
    const options = [
        ...new Set([
            ...given,
            // An alias is allowed through the value it belongs to.
            ...held.map((value) => valueNamed(aliases, key, value)),
            ...aliases.map((alias) => alias.value),
        ]),
    ];

    if (options.length === 0) {
        throw new BadRequestException(SELECT_NEEDS_OPTION_MESSAGE);
    }

    // More different values than a select field can have options.
    if (!selectOptionsSchema.safeParse(options).success) {
        throw new ConflictException(NOT_CONVERTIBLE_MESSAGE);
    }

    return options;
}
