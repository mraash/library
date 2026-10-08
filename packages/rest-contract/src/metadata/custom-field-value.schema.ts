import { z } from 'zod';

import {
    customBooleanValueSchema,
    customDateValueSchema,
    customListValueSchema,
    customLongTextValueSchema,
    customNumberValueSchema,
    customSelectValueSchema,
    customTextValueSchema,
} from './field.schema.js';

/** The value of one custom field on one e-book, typed by the field. */
export const customFieldValueSchema = z.discriminatedUnion('type', [
    z.object({
        fieldId: z.uuid(),
        type: z.literal('text'),
        value: customTextValueSchema,
    }),
    z.object({
        fieldId: z.uuid(),
        type: z.literal('longText'),
        value: customLongTextValueSchema,
    }),
    z.object({
        fieldId: z.uuid(),
        type: z.literal('number'),
        value: customNumberValueSchema,
    }),
    z.object({
        fieldId: z.uuid(),
        type: z.literal('date'),
        value: customDateValueSchema,
    }),
    z.object({
        fieldId: z.uuid(),
        type: z.literal('boolean'),
        value: customBooleanValueSchema,
    }),
    z.object({
        fieldId: z.uuid(),
        type: z.literal('select'),
        value: customSelectValueSchema,
    }),
    z.object({
        fieldId: z.uuid(),
        type: z.literal('list'),
        value: customListValueSchema,
    }),
]);

export type CustomFieldValue = z.infer<typeof customFieldValueSchema>;

/**
 * A change to one custom field on one e-book: a new value, or null to clear
 * it. The type must match the field's; the API refuses a mismatch.
 */
export const customFieldValueChangeSchema = z.discriminatedUnion('type', [
    z.object({
        fieldId: z.uuid(),
        type: z.literal('text'),
        value: customTextValueSchema.nullable(),
    }),
    z.object({
        fieldId: z.uuid(),
        type: z.literal('longText'),
        value: customLongTextValueSchema.nullable(),
    }),
    z.object({
        fieldId: z.uuid(),
        type: z.literal('number'),
        value: customNumberValueSchema.nullable(),
    }),
    z.object({
        fieldId: z.uuid(),
        type: z.literal('date'),
        value: customDateValueSchema.nullable(),
    }),
    z.object({
        fieldId: z.uuid(),
        type: z.literal('boolean'),
        value: customBooleanValueSchema.nullable(),
    }),
    z.object({
        fieldId: z.uuid(),
        type: z.literal('select'),
        value: customSelectValueSchema.nullable(),
    }),
    z.object({
        fieldId: z.uuid(),
        type: z.literal('list'),
        value: customListValueSchema.nullable(),
    }),
]);

export type CustomFieldValueChange = z.infer<
    typeof customFieldValueChangeSchema
>;
