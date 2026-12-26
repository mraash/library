import { z } from 'zod';

import {
    DEFAULT_METADATA_FIELDS,
    metadataFieldNameSchema,
    metadataFieldTypeSchema,
    selectOptionsSchema,
} from './field.schema.js';
import { metadataFieldStateSchema } from './metadata-field.schema.js';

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
                message: 'A select field needs at least one option',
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
 * The type is fixed once a field exists; stored values are typed by it. Of a
 * default field, only whether it is global and its state can change.
 */
export const updateMetadataFieldRequestSchema = z.object({
    name: customFieldNameSchema.optional(),
    /** Replaces the options of a select field; refused for other types. */
    options: selectOptionsSchema.min(1).optional(),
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
