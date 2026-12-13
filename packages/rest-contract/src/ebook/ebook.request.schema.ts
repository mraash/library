import { z } from 'zod';

import { customFieldValueChangeSchema } from '../metadata/custom-field-value.schema.js';
import {
    authorsSchema,
    descriptionSchema,
    ebookTitleSchema,
    isbnInputSchema,
    languageSchema,
    metadataFieldKeySchema,
    type MetadataFieldType,
    publisherSchema,
    seriesNumberSchema,
    seriesSchema,
    tagsSchema,
    yearSchema,
} from '../metadata/field.schema.js';
import { organizationFieldKeySchema } from '../organization/organization-field.schema.js';
import {
    ebookFilenameSchema,
    ebookSortFieldSchema,
    sortDirectionSchema,
} from './field.schema.js';
import {
    type FilterCondition,
    filterConditionSchema,
} from './filter.schema.js';

const DEFAULT_PAGE_SIZE = 20;
/** The most e-books one list request returns. */
export const EBOOK_LIST_MAX_PAGE_SIZE = 100;
const MAX_DOWNLOAD_MANY_IDS = 50;
const MAX_FILTER_CONDITIONS = 20;
const MAX_CUSTOM_FIELD_CHANGES = 200;
const MAX_BULK_EDIT_IDS = 500;
const MAX_BULK_EDIT_CHANGES = 20;

/** The file itself travels as multipart; this only covers the title override. */
export const createEbookRequestSchema = z.object({
    title: ebookTitleSchema.optional(),
});

export type CreateEbookRequest = z.infer<typeof createEbookRequestSchema>;

/**
 * Where a new cover image goes: in place of the current cover (in a PDF,
 * the first page), or, in a PDF only, as a new first page.
 */
export const coverPlacementSchema = z.enum(['replace', 'add']);

export type CoverPlacement = z.infer<typeof coverPlacementSchema>;

/** The image itself travels as multipart; this only says where it goes. */
export const changeCoverRequestSchema = z.object({
    placement: coverPlacementSchema,
});

export type ChangeCoverRequest = z.infer<typeof changeCoverRequestSchema>;

/**
 * A partial update: an absent field stays as it is, null clears it. The
 * title is required on every e-book, so it can change but not be cleared.
 */
export const updateEbookRequestSchema = z.object({
    title: ebookTitleSchema.optional(),
    authors: authorsSchema.optional(),
    language: languageSchema.nullable().optional(),
    publisher: publisherSchema.nullable().optional(),
    year: yearSchema.nullable().optional(),
    isbn: isbnInputSchema.nullable().optional(),
    series: seriesSchema.nullable().optional(),
    seriesNumber: seriesNumberSchema.nullable().optional(),
    description: descriptionSchema.nullable().optional(),
    tags: tagsSchema.optional(),
    customFields: z
        .array(customFieldValueChangeSchema)
        .max(MAX_CUSTOM_FIELD_CHANGES)
        .refine(
            (changes) =>
                new Set(changes.map((change) => change.fieldId)).size ===
                changes.length,
            { message: 'Each custom field may change only once' },
        )
        .optional(),
    categoryId: z.uuid().nullable().optional(),
    statusId: z.uuid().nullable().optional(),
    /**
     * Renames the file: the whole name, with an extension that matches the
     * format. Only an e-book with a file attached has a name to change.
     */
    filename: ebookFilenameSchema.optional(),
});

export type UpdateEbookRequest = z.infer<typeof updateEbookRequestSchema>;

export type UpdateEbookInput = z.input<typeof updateEbookRequestSchema>;

/** A query string carries the filter as JSON: an array of conditions. */
const filtersQuerySchema = z
    .string()
    .transform((raw, context): unknown => {
        try {
            return JSON.parse(raw);
        } catch {
            context.addIssue({
                code: 'custom',
                message: 'The filters must be JSON',
            });

            return z.NEVER;
        }
    })
    .pipe(z.array(filterConditionSchema).max(MAX_FILTER_CONDITIONS));

export const ebookListQuerySchema = z.object({
    page: z.coerce.number().int().positive().default(1),
    pageSize: z.coerce
        .number()
        .int()
        .positive()
        .max(EBOOK_LIST_MAX_PAGE_SIZE)
        .default(DEFAULT_PAGE_SIZE),
    /** Matches the title, ignoring case. */
    search: z.string().trim().optional(),
    filters: filtersQuerySchema.optional(),
    sortBy: ebookSortFieldSchema.default('createdAt'),
    sortDir: sortDirectionSchema.default('desc'),
});

export type EbookListQuery = z.infer<typeof ebookListQuerySchema>;

/** Encodes conditions the way the list query expects them. */
export function encodeFilters(conditions: readonly FilterCondition[]): string {
    return JSON.stringify(conditions);
}

export const downloadManyRequestSchema = z.object({
    ids: z.array(z.uuid()).min(1).max(MAX_DOWNLOAD_MANY_IDS),
});

export type DownloadManyRequest = z.infer<typeof downloadManyRequestSchema>;

export const bulkEditOperationSchema = z.enum([
    'set',
    'clear',
    'add',
    'remove',
]);

export type BulkEditOperation = z.infer<typeof bulkEditOperationSchema>;

/** Adding and removing items only applies to lists. */
export const BULK_EDIT_OPERATIONS_BY_TYPE: Readonly<
    Record<MetadataFieldType, readonly BulkEditOperation[]>
> = {
    text: ['set', 'clear'],
    longText: ['set', 'clear'],
    number: ['set', 'clear'],
    date: ['set', 'clear'],
    boolean: ['set', 'clear'],
    select: ['set', 'clear'],
    list: ['set', 'clear', 'add', 'remove'],
};

/** Any field a bulk edit can change; organization fields change like selects. */
export const bulkEditFieldSchema = z.union([
    metadataFieldKeySchema,
    organizationFieldKeySchema,
]);

export type BulkEditField = z.infer<typeof bulkEditFieldSchema>;

/**
 * One change applied to every selected e-book. The value must suit the
 * field's type (for add and remove, the list items; for an organization
 * field, the id); clear takes none.
 */
export const bulkEditChangeSchema = z.object({
    field: bulkEditFieldSchema,
    operation: bulkEditOperationSchema,
    value: z
        .union([z.string(), z.number(), z.boolean(), z.array(z.string())])
        .optional(),
});

export type BulkEditChange = z.infer<typeof bulkEditChangeSchema>;

export const bulkEditRequestSchema = z.object({
    ids: z.array(z.uuid()).min(1).max(MAX_BULK_EDIT_IDS),
    changes: z
        .array(bulkEditChangeSchema)
        .min(1)
        .max(MAX_BULK_EDIT_CHANGES)
        .refine(
            (changes) =>
                new Set(changes.map((change) => change.field)).size ===
                changes.length,
            { message: 'Each field may change only once' },
        ),
});

export type BulkEditRequest = z.infer<typeof bulkEditRequestSchema>;
