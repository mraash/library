import {
    createStatusRequestSchema,
    setDefaultStatusRequestSchema,
    statusListResponseSchema,
    statusSchema,
    updateStatusRequestSchema,
} from '@coorpus/rest-contract';
import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export class CreateStatusDto extends createZodDto(createStatusRequestSchema) {}

export class UpdateStatusDto extends createZodDto(updateStatusRequestSchema) {}

export class SetDefaultStatusDto extends createZodDto(
    setDefaultStatusRequestSchema,
) {}

export class StatusIdParamsDto extends createZodDto(
    z.object({ id: z.uuid() }),
) {}

export class StatusResponseDto extends createZodDto(statusSchema) {}

export class StatusListResponseDto extends createZodDto(
    statusListResponseSchema,
) {}
