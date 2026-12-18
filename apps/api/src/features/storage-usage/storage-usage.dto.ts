import { storageUsageResponseSchema } from '@coorpus/rest-contract';
import { createZodDto } from 'nestjs-zod';

export class StorageUsageResponseDto extends createZodDto(
    storageUsageResponseSchema,
) {}
