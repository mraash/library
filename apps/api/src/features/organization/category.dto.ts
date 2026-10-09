import {
    categoryListResponseSchema,
    categorySchema,
    createCategoryRequestSchema,
    updateCategoryRequestSchema,
} from '@coorpus/rest-contract';
import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export class CreateCategoryDto extends createZodDto(
    createCategoryRequestSchema,
) {}

export class UpdateCategoryDto extends createZodDto(
    updateCategoryRequestSchema,
) {}

export class CategoryIdParamsDto extends createZodDto(
    z.object({ id: z.uuid() }),
) {}

export class CategoryResponseDto extends createZodDto(categorySchema) {}

export class CategoryListResponseDto extends createZodDto(
    categoryListResponseSchema,
) {}
