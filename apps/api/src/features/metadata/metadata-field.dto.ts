import {
    createMetadataFieldRequestSchema,
    deleteFieldValuesRequestSchema,
    mergeFieldValuesRequestSchema,
    metadataFieldKeySchema,
    metadataFieldListResponseSchema,
    metadataFieldSchema,
    metadataFieldValueListResponseSchema,
    replaceFieldValueRequestSchema,
    updateMetadataFieldRequestSchema,
} from '@coorpus/rest-contract';
import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export class CreateMetadataFieldDto extends createZodDto(
    createMetadataFieldRequestSchema,
) {}

export class UpdateMetadataFieldDto extends createZodDto(
    updateMetadataFieldRequestSchema,
) {}

export class ReplaceFieldValueDto extends createZodDto(
    replaceFieldValueRequestSchema,
) {}

export class DeleteFieldValuesDto extends createZodDto(
    deleteFieldValuesRequestSchema,
) {}

export class MergeFieldValuesDto extends createZodDto(
    mergeFieldValuesRequestSchema,
) {}

export class MetadataFieldKeyParamsDto extends createZodDto(
    z.object({ key: metadataFieldKeySchema }),
) {}

export class MetadataFieldResponseDto extends createZodDto(
    metadataFieldSchema,
) {}

export class MetadataFieldListResponseDto extends createZodDto(
    metadataFieldListResponseSchema,
) {}

export class MetadataFieldValueListResponseDto extends createZodDto(
    metadataFieldValueListResponseSchema,
) {}
