import { z } from 'zod';

import { customFieldValueChangeSchema } from '../metadata/custom-field-value.schema.js';
import {
    authorsSchema,
    defaultMetadataFieldKeySchema,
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

const MAX_DELETE_MANY_IDS = 500;
const MAX_BULK_EDIT_CHANGES = 20;
const MAX_FILE_CUSTOM_FIELDS = 200;

/**
 * Text that holds JSON, for a value that travels where only text can: in a
 * query string or a multipart body. The parsed value is then checked as usual.
 */
function jsonTextSchema(message: string): z.ZodType<unknown, string> {
    return z.string().transform((raw, context): unknown => {
        try {
            return JSON.parse(raw);
        } catch {
            context.addIssue({ code: 'custom', message });

            return z.NEVER;
        }
    });
}

/** Whether no item of the list appears twice. */
function hasUniqueItems(items: readonly string[]): boolean {
    return new Set(items).size === items.length;
}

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

/** Which cover an empty e-book keeps when the file it gets has one too. */
export const coverSourceSchema = z.enum(['saved', 'file']);

export type CoverSource = z.infer<typeof coverSourceSchema>;

/**
 * What an empty e-book keeps when a file is attached to it. Every field not
 * listed keeps the saved value, and so does a listed field the file has no
 * value in.
 */
export const attachFileChoicesSchema = z.object({
    /** The default fields that take the file's value. */
    defaultFields: z
        .array(defaultMetadataFieldKeySchema)
        .refine(hasUniqueItems, { message: 'Each field may be listed once' }),
    /**
     * The file's own named fields that take the file's value, by the name
     * the file gives them; each goes to the user's field of that name,
     * ignoring case, which is created when missing.
     */
    customFields: z
        .array(z.string().min(1))
        .max(MAX_FILE_CUSTOM_FIELDS)
        .refine(hasUniqueItems, { message: 'Each field may be listed once' }),
    /**
     * Only asked when both have a cover; otherwise the one cover there is
     * is kept. A saved cover that is kept is written into the file.
     */
    cover: coverSourceSchema,
    /** Where a kept saved cover goes in a PDF; any other format replaces. */
    coverPlacement: coverPlacementSchema,
});

export type AttachFileChoices = z.infer<typeof attachFileChoicesSchema>;

/**
 * The file itself travels as multipart, and so the choices travel as JSON
 * text beside it.
 */
export const attachFileRequestSchema = z.object({
    choices: jsonTextSchema('The choices must be JSON').pipe(
        attachFileChoicesSchema,
    ),
});

export type AttachFileRequest = z.infer<typeof attachFileRequestSchema>;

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

/**
 * An e-book with no file attached (E-06): its metadata and organization as
 * an update sets them, with the title required. A status left out is the
 * user's default one.
 */
export const createEmptyEbookRequestSchema = updateEbookRequestSchema
    .omit({ filename: true })
    .extend({ title: ebookTitleSchema });

export type CreateEmptyEbookRequest = z.infer<
    typeof createEmptyEbookRequestSchema
>;

/** A query string carries the filter as JSON: an array of conditions. */
const filtersQuerySchema = jsonTextSchema('The filters must be JSON').pipe(
    z.array(filterConditionSchema).max(MAX_FILTER_CONDITIONS),
);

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

export const deleteManyRequestSchema = z.object({
    ids: z.array(z.uuid()).min(1).max(MAX_DELETE_MANY_IDS),
});

export type DeleteManyRequest = z.infer<typeof deleteManyRequestSchema>;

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
