import {
    bulkEditRequestSchema,
    bulkEditResponseSchema,
    createEbookRequestSchema,
    downloadManyRequestSchema,
    ebookListQuerySchema,
    ebookListResponseSchema,
    ebookSchema,
    updateEbookRequestSchema,
} from '@coorpus/rest-contract';
import { createZodDto } from 'nestjs-zod';

export class CreateEbookDto extends createZodDto(createEbookRequestSchema) {}

export class UpdateEbookDto extends createZodDto(updateEbookRequestSchema) {}

export class EbookListQueryDto extends createZodDto(ebookListQuerySchema) {}

export class DownloadManyDto extends createZodDto(downloadManyRequestSchema) {}

export class EbookResponseDto extends createZodDto(ebookSchema) {}

export class EbookListResponseDto extends createZodDto(
    ebookListResponseSchema,
) {}

export class BulkEditDto extends createZodDto(bulkEditRequestSchema) {}

export class BulkEditResponseDto extends createZodDto(bulkEditResponseSchema) {}
