import { z } from 'zod';

const TITLE_MAX_LENGTH = 300;

export const ebookTitleSchema = z.string().trim().min(1).max(TITLE_MAX_LENGTH);

/** The formats E-02 accepts; the wire form is lowercase. */
export const ebookFormatSchema = z.enum(['pdf', 'epub', 'fb2']);

export const ebookSortFieldSchema = z.enum([
    'title',
    'createdAt',
    'fileSizeBytes',
]);

export const sortDirectionSchema = z.enum(['asc', 'desc']);
