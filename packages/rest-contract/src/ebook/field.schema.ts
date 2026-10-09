import { z } from 'zod';

import { metadataFieldKeySchema } from '../metadata/field.schema.js';
import { organizationFieldKeySchema } from '../organization/organization-field.schema.js';

/** The formats E-02 accepts; the wire form is lowercase. */
export const ebookFormatSchema = z.enum(['pdf', 'epub', 'fb2']);

/** Fields of the e-book's file, sortable beside the metadata. */
export const ebookFileSortFieldSchema = z.enum(['createdAt', 'fileSizeBytes']);

/** A category sorts by its path from the top, a status by its position. */
export const ebookSortFieldSchema = z.union([
    metadataFieldKeySchema,
    organizationFieldKeySchema,
    ebookFileSortFieldSchema,
]);

export type EbookSortField = z.infer<typeof ebookSortFieldSchema>;

export const sortDirectionSchema = z.enum(['asc', 'desc']);

export type SortDirection = z.infer<typeof sortDirectionSchema>;
