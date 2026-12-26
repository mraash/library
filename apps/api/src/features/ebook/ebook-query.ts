import { Prisma } from '@coorpus/prisma-client';
import {
    customDateValueSchema,
    ebookFileSortFieldSchema,
    ebookFormatSchema,
    type EbookSortField,
    FILTER_OPERATORS_BY_TYPE,
    type FilterCondition,
    isOrganizationFieldKey,
    metadataFieldKeySchema,
    type MetadataFieldType,
    type OrganizationFieldKey,
    type SortDirection,
    VALUELESS_FILTER_OPERATORS,
} from '@coorpus/rest-contract';
import { BadRequestException } from '@nestjs/common';
import type { z } from 'zod';

import { naturalSortSql } from '../../prisma/natural-sort';
import { type CustomFieldMap, resolveFieldRef } from '../metadata/field-ref';
import { fieldValueSql } from '../metadata/field-sql';
import { namesOfValue, type ValueAlias } from '../metadata/value-aliases';
import {
    organizationConditionSql,
    organizationSortSql,
} from '../organization/organization-sql';
import { storedFormatForWire } from './ebook-format';

/** A field as the list query sees it: its SQL value and its type. */
interface QueryField {
    readonly name: string;
    readonly type: MetadataFieldType;
    readonly value: Prisma.Sql;
    /** Every name of a value given by one of its names, itself included. */
    readonly namesOf: (name: string) => string[];
}

const FORMAT_FIELD: QueryField = {
    name: 'Format',
    type: 'select',
    value: Prisma.sql`e."format"::text`,
    namesOf: (name) => [name],
};

const FILE_SORT_COLUMNS: Readonly<
    Record<z.infer<typeof ebookFileSortFieldSchema>, Prisma.Sql>
> = {
    createdAt: Prisma.sql`e."created_at"`,
    fileSizeBytes: Prisma.sql`e."file_size_bytes"`,
};

/**
 * The WHERE clause for the user's e-books matching the search and every
 * condition. A value of a select or list field is matched under any of its
 * names. The e-book row is aliased `e`.
 */
export function ebookWhereSql(
    userId: string,
    search: string | undefined,
    conditions: readonly FilterCondition[],
    customFields: CustomFieldMap,
    aliases: readonly ValueAlias[],
): Prisma.Sql {
    const clauses = [Prisma.sql`e."user_id" = ${userId}::uuid`];

    if (search !== undefined && search !== '') {
        clauses.push(Prisma.sql`e."title" ILIKE ${containsPattern(search)}`);
    }

    for (const condition of conditions) {
        clauses.push(conditionSql(condition, customFields, aliases));
    }

    return Prisma.join(clauses, ' AND ');
}

/**
 * The ORDER BY list: text ignores case and puts numbers in numeric order, a
 * list sorts by its first item, an empty value goes last either way, and
 * ties fall back to the newest first.
 */
export function ebookOrderSql(
    sortBy: EbookSortField,
    direction: SortDirection,
    customFields: CustomFieldMap,
): Prisma.Sql {
    const sortValue = sortValueSql(sortBy, customFields);
    const dir = Prisma.raw(direction === 'asc' ? 'ASC' : 'DESC');

    return Prisma.sql`${sortValue} ${dir} NULLS LAST, e."created_at" DESC, e."id"`;
}

function sortValueSql(
    sortBy: EbookSortField,
    customFields: CustomFieldMap,
): Prisma.Sql {
    const fileField = ebookFileSortFieldSchema.safeParse(sortBy);

    if (fileField.success) {
        return FILE_SORT_COLUMNS[fileField.data];
    }

    if (isOrganizationFieldKey(sortBy)) {
        return organizationSortSql(sortBy);
    }

    const ref = resolveFieldRef(
        metadataFieldKeySchema.parse(sortBy),
        customFields,
    );
    const value = fieldValueSql(ref);

    switch (ref.type) {
        case 'text':
        case 'longText':
        case 'select':
            return naturalSortSql(value);
        case 'list':
            return naturalSortSql(Prisma.sql`(${value})[1]`);
        case 'number':
        case 'date':
        case 'boolean':
            return value;
    }
}

function queryField(
    field: Exclude<FilterCondition['field'], OrganizationFieldKey>,
    customFields: CustomFieldMap,
    aliases: readonly ValueAlias[],
): QueryField {
    if (field === 'format') {
        return FORMAT_FIELD;
    }

    const ref = resolveFieldRef(field, customFields);

    return {
        name: ref.name,
        type: ref.type,
        value: fieldValueSql(ref),
        namesOf: (name) => namesOfValue(aliases, field, name),
    };
}

function conditionSql(
    condition: FilterCondition,
    customFields: CustomFieldMap,
    aliases: readonly ValueAlias[],
): Prisma.Sql {
    if (isOrganizationFieldKey(condition.field)) {
        return organizationConditionSql(
            condition.field,
            condition.operator,
            condition.value,
        );
    }

    const field = queryField(condition.field, customFields, aliases);
    const { operator } = condition;

    if (!FILTER_OPERATORS_BY_TYPE[field.type].includes(operator)) {
        throw new BadRequestException(
            `The field "${field.name}" cannot be filtered with "${operator}"`,
        );
    }

    if (field.type === 'list') {
        return listConditionSql(field, condition);
    }

    if (operator === 'isEmpty') {
        return Prisma.sql`${field.value} IS NULL`;
    }

    if (operator === 'isNotEmpty') {
        return Prisma.sql`${field.value} IS NOT NULL`;
    }

    if (field.type === 'select' && field !== FORMAT_FIELD) {
        const names = field.namesOf(requireString(field, condition));

        return operator === 'is'
            ? Prisma.sql`${field.value} = ANY(${names}::text[])`
            : Prisma.sql`(${field.value} IS NULL OR ${field.value} <> ALL(${names}::text[]))`;
    }

    const value = conditionValueSql(field, condition);

    switch (operator) {
        case 'is':
            return isText(field.type)
                ? Prisma.sql`lower(${field.value}) = lower(${value})`
                : Prisma.sql`${field.value} = ${value}`;
        case 'isNot':
            return isText(field.type)
                ? Prisma.sql`(${field.value} IS NULL OR lower(${field.value}) <> lower(${value}))`
                : Prisma.sql`(${field.value} IS NULL OR ${field.value} <> ${value})`;
        case 'contains':
            return Prisma.sql`${field.value} ILIKE ${containsPattern(
                requireString(field, condition),
            )}`;
        case 'lessThan':
            return Prisma.sql`${field.value} < ${value}`;
        case 'greaterThan':
            return Prisma.sql`${field.value} > ${value}`;
    }
}

function listConditionSql(
    field: QueryField,
    condition: FilterCondition,
): Prisma.Sql {
    switch (condition.operator) {
        case 'isEmpty':
            return Prisma.sql`cardinality(${field.value}) = 0`;
        case 'isNotEmpty':
            return Prisma.sql`cardinality(${field.value}) > 0`;
        default:
            return Prisma.sql`EXISTS (
                SELECT 1 FROM unnest(${field.value}) AS item
                WHERE lower(item) IN (
                    SELECT lower(name)
                    FROM unnest(${field.namesOf(
                        requireString(field, condition),
                    )}::text[]) AS name
                )
            )`;
    }
}

/** The condition's value as a typed SQL parameter, checked against the field. */
function conditionValueSql(
    field: QueryField,
    condition: FilterCondition,
): Prisma.Sql {
    if (field === FORMAT_FIELD) {
        const format = ebookFormatSchema.safeParse(condition.value);

        if (!format.success) {
            throw invalidValue(field);
        }

        return Prisma.sql`${storedFormatForWire(format.data)}`;
    }

    switch (field.type) {
        case 'number':
            if (typeof condition.value !== 'number') {
                throw invalidValue(field);
            }

            return Prisma.sql`${condition.value}`;
        case 'date': {
            const date = customDateValueSchema.safeParse(condition.value);

            if (!date.success) {
                throw invalidValue(field);
            }

            return Prisma.sql`${date.data}::date`;
        }
        case 'boolean':
            if (typeof condition.value !== 'boolean') {
                throw invalidValue(field);
            }

            return Prisma.sql`${condition.value}`;
        case 'text':
        case 'longText':
        case 'select':
        case 'list':
            return Prisma.sql`${requireString(field, condition)}`;
    }
}

function requireString(field: QueryField, condition: FilterCondition): string {
    if (typeof condition.value !== 'string' || condition.value === '') {
        throw invalidValue(field);
    }

    if (VALUELESS_FILTER_OPERATORS.includes(condition.operator)) {
        // Callers handle these operators before asking for a value.
        throw new Error(`"${condition.operator}" takes no value`);
    }

    return condition.value;
}

function isText(type: MetadataFieldType): boolean {
    return type === 'text' || type === 'longText';
}

function invalidValue(field: QueryField): BadRequestException {
    return new BadRequestException(
        `The filter value does not suit the field "${field.name}"`,
    );
}

/** An ILIKE pattern matching the text anywhere, with wildcards escaped. */
function containsPattern(text: string): string {
    return `%${text.replace(/[\\%_]/g, (character) => `\\${character}`)}%`;
}
