import { z } from 'zod';

import {
    metadataFieldKeySchema,
    type MetadataFieldType,
} from '../metadata/field.schema.js';
import { organizationFieldKeySchema } from '../organization/organization-field.schema.js';

const FILTER_TEXT_MAX_LENGTH = 1000;

/**
 * The format filters like a select field over the format names; a category
 * and a status like one over ids. A category matches its sub-categories too.
 */
export const ebookFilterFieldSchema = z.union([
    metadataFieldKeySchema,
    organizationFieldKeySchema,
    z.literal('format'),
]);

export type EbookFilterField = z.infer<typeof ebookFilterFieldSchema>;

export const filterOperatorSchema = z.enum([
    'is',
    'isNot',
    'contains',
    'lessThan',
    'greaterThan',
    'isEmpty',
    'isNotEmpty',
]);

export type FilterOperator = z.infer<typeof filterOperatorSchema>;

/**
 * The operators each field type can be filtered with. Text matches ignore
 * case; a list "contains" an item equal to the value.
 */
export const FILTER_OPERATORS_BY_TYPE: Readonly<
    Record<MetadataFieldType, readonly FilterOperator[]>
> = {
    text: ['is', 'isNot', 'contains', 'isEmpty', 'isNotEmpty'],
    longText: ['contains', 'isEmpty', 'isNotEmpty'],
    number: ['is', 'lessThan', 'greaterThan', 'isEmpty', 'isNotEmpty'],
    date: ['is', 'lessThan', 'greaterThan', 'isEmpty', 'isNotEmpty'],
    boolean: ['is', 'isEmpty', 'isNotEmpty'],
    select: ['is', 'isNot', 'isEmpty', 'isNotEmpty'],
    list: ['contains', 'isEmpty', 'isNotEmpty'],
};

/** The operators that take no value. */
export const VALUELESS_FILTER_OPERATORS: readonly FilterOperator[] = [
    'isEmpty',
    'isNotEmpty',
];

/**
 * One condition of a catalog filter; conditions combine with AND. The value
 * must suit the field's type (a date as YYYY-MM-DD); the API checks it.
 */
export const filterConditionSchema = z.object({
    field: ebookFilterFieldSchema,
    operator: filterOperatorSchema,
    value: z
        .union([
            z.string().max(FILTER_TEXT_MAX_LENGTH),
            z.number(),
            z.boolean(),
        ])
        .optional(),
});

export type FilterCondition = z.infer<typeof filterConditionSchema>;
