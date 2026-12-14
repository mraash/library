import {
    attachFileRequestSchema,
    bulkEditRequestSchema,
    bulkEditResponseSchema,
    changeCoverRequestSchema,
    createEbookRequestSchema,
    createEmptyEbookRequestSchema,
    downloadManyRequestSchema,
    ebookListQuerySchema,
    ebookListResponseSchema,
    ebookSchema,
    fileMetadataPreviewSchema,
    updateEbookRequestSchema,
} from '@coorpus/rest-contract';
import { createZodDto } from 'nestjs-zod';

export class CreateEbookDto extends createZodDto(createEbookRequestSchema) {}

export class CreateEmptyEbookDto extends createZodDto(
    createEmptyEbookRequestSchema,
) {}

export class AttachFileDto extends createZodDto(attachFileRequestSchema) {}

export class FileMetadataPreviewDto extends createZodDto(
    fileMetadataPreviewSchema,
) {}

export class UpdateEbookDto extends createZodDto(updateEbookRequestSchema) {}

export class ChangeCoverDto extends createZodDto(changeCoverRequestSchema) {}

export class EbookListQueryDto extends createZodDto(ebookListQuerySchema) {}

export class DownloadManyDto extends createZodDto(downloadManyRequestSchema) {}

export class EbookResponseDto extends createZodDto(ebookSchema) {}

export class EbookListResponseDto extends createZodDto(
    ebookListResponseSchema,
) {}

export class BulkEditDto extends createZodDto(bulkEditRequestSchema) {}

export class BulkEditResponseDto extends createZodDto(bulkEditResponseSchema) {}
