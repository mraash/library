import { Prisma } from '@coorpus/prisma-client';
import {
    LONG_TEXT_START_LENGTH,
    type MetadataFieldType,
} from '@coorpus/rest-contract';

import type { FieldRef } from './field-ref';

/** The ebook_field_values column that holds values of each type. */
const VALUE_COLUMNS: Readonly<Record<MetadataFieldType, string>> = {
    text: 'text_value',
    longText: 'text_value',
    number: 'number_value',
    date: 'date_value',
    boolean: 'boolean_value',
    select: 'text_value',
    list: 'list_value',
};

export function valueColumnOf(type: MetadataFieldType): string {
    return VALUE_COLUMNS[type];
}

/**
 * The SQL expression for a field's value on the e-book aliased `e`. A list
 * is never NULL, only empty; any other type is NULL when it has no value.
 * Column names only ever come from the constant tables, never from input.
 */
export function fieldValueSql(ref: FieldRef): Prisma.Sql {
    if (ref.kind === 'default') {
        return Prisma.raw(`e."${ref.column}"`);
    }

    const value = Prisma.sql`(SELECT v.${Prisma.raw(`"${valueColumnOf(ref.type)}"`)}
        FROM "ebook_field_values" v
        WHERE v."ebook_id" = e."id" AND v."field_id" = ${ref.field.id}::uuid)`;

    return ref.type === 'list'
        ? Prisma.sql`COALESCE(${value}, ARRAY[]::text[])`
        : value;
}

/**
 * A date browses as YYYY-MM-DD, the way the API carries dates; a long text by
 * its start, with one character more to tell that the text goes on.
 */
export function browsedValueSql(ref: FieldRef, value: Prisma.Sql): Prisma.Sql {
    switch (ref.type) {
        case 'date':
            return Prisma.sql`to_char(${value}, 'YYYY-MM-DD')`;
        case 'longText':
            return Prisma.sql`left(${value}, ${LONG_TEXT_START_LENGTH + 1}::int)`;
        default:
            return value;
    }
}
