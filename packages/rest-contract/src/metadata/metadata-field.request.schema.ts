import { z } from 'zod';

import {
    DEFAULT_METADATA_FIELDS,
    metadataFieldNameSchema,
    metadataFieldTypeSchema,
    selectOptionsSchema,
    valueAliasesSchema,
} from './field.schema.js';
import {
    LISTED_VALUES_MAX_ITEMS,
    listedValueSchema,
} from './metadata-field.response.schema.js';
import { metadataFieldStateSchema } from './metadata-field.schema.js';

export const SELECT_NEEDS_OPTION_MESSAGE =
    'A select field needs at least one option';

/** The type cannot change: some e-book has a value the new type cannot hold. */
export const NOT_CONVERTIBLE_MESSAGE =
    'Some values cannot be converted to this type';

/** The type cannot change to one whose values have no aliases. */
export const TYPE_WITHOUT_ALIASES_MESSAGE =
    'The values of this field have aliases';

/** The new name is that of another value; `merge` makes the two one. */
export const VALUE_TAKEN_MESSAGE = 'Another value already has this name';

export const ALIAS_TAKEN_MESSAGE = 'An alias can belong to only one value';

export const ALIAS_HAS_ALIASES_MESSAGE =
    'A value that has aliases cannot be an alias itself';

/** Without the alias, a select field would hold what is not its option. */
export const ALIAS_IN_USE_MESSAGE = 'An alias that is in use cannot be removed';

/** A custom field may not be named like a default one, in any case. */
const customFieldNameSchema = metadataFieldNameSchema.refine(
    (name) =>
        !DEFAULT_METADATA_FIELDS.some(
            (field) => field.name.toLowerCase() === name.toLowerCase(),
        ),
    { message: 'A default field already has this name' },
);

export const createMetadataFieldRequestSchema = z
    .object({
        name: customFieldNameSchema,
        type: metadataFieldTypeSchema,
        options: selectOptionsSchema.default([]),
    })
    .superRefine((request, context) => {
        if (request.type === 'select' && request.options.length === 0) {
            context.addIssue({
                code: 'custom',
                path: ['options'],
                message: SELECT_NEEDS_OPTION_MESSAGE,
            });
        }

        if (request.type !== 'select' && request.options.length > 0) {
            context.addIssue({
                code: 'custom',
                path: ['options'],
                message: 'Only a select field has options',
            });
        }
    });

export type CreateMetadataFieldRequest = z.infer<
    typeof createMetadataFieldRequestSchema
>;

export type CreateMetadataFieldInput = z.input<
    typeof createMetadataFieldRequestSchema
>;

/**
 * Of a default field, only whether it is global and its state can change, and
 * the options of the language.
 */
export const updateMetadataFieldRequestSchema = z.object({
    name: customFieldNameSchema.optional(),
    /**
     * Converts the field's values on every e-book. Refused when there is one
     * the new type cannot hold.
     */
    type: metadataFieldTypeSchema.optional(),
    /**
     * Replaces the options of a select field; refused for other types. A field
     * that becomes a select has its values as options besides these. Only the
     * language may be left without any.
     */
    options: selectOptionsSchema.optional(),
    /** Makes the field global or local; a new custom field is local. */
    isGlobal: z.boolean().optional(),
    /**
     * Any state but active deletes the field's values from every e-book, files
     * included. Refused where the field cannot have the state.
     */
    state: metadataFieldStateSchema.optional(),
});

export type UpdateMetadataFieldRequest = z.infer<
    typeof updateMetadataFieldRequestSchema
>;

/**
 * Replaces one value of a field, on every e-book too, and its aliases. A long
 * text is given whole.
 */
export const replaceFieldValueRequestSchema = z.object({
    value: z.union([z.string().min(1), z.number(), z.boolean()]),
    /** The same as the value to change its aliases only. */
    newValue: z.union([z.string().trim().min(1), z.number(), z.boolean()]),
    /** All its aliases; a value it merges with keeps its own besides these. */
    aliases: valueAliasesSchema,
    /**
     * Whether the value may become one with another that already has the new
     * name, itself or as an alias. Refused otherwise, as it cannot be undone.
     */
    merge: z.boolean(),
});

export type ReplaceFieldValueRequest = z.infer<
    typeof replaceFieldValueRequestSchema
>;

/**
 * Deletes values of a field from every e-book, files included, together with
 * their aliases. Each is given as the list of the field's values has it.
 */
export const deleteFieldValuesRequestSchema = z.object({
    values: z.array(listedValueSchema).min(1).max(LISTED_VALUES_MAX_ITEMS),
});

export type DeleteFieldValuesRequest = z.infer<
    typeof deleteFieldValuesRequestSchema
>;

/**
 * Makes values of a field one with another of its values, on every e-book too.
 * That one gets their aliases besides its own.
 */
export const mergeFieldValuesRequestSchema = z
    .object({
        values: z.array(z.string().min(1)).min(1).max(LISTED_VALUES_MAX_ITEMS),
        target: z.string().min(1),
    })
    .refine((request) => !request.values.includes(request.target), {
        path: ['target'],
        message: 'A value cannot merge with itself',
    });

export type MergeFieldValuesRequest = z.infer<
    typeof mergeFieldValuesRequestSchema
>;
