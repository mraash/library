import {
    createMetadataFieldRequestSchema,
    metadataFieldKeySchema,
    metadataFieldListResponseSchema,
    metadataFieldSchema,
    metadataFieldValueListResponseSchema,
    replaceValueAliasesRequestSchema,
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

export class ReplaceValueAliasesDto extends createZodDto(
    replaceValueAliasesRequestSchema,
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
