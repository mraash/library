import { pinnedFieldsSchema } from '@coorpus/rest-contract';
import { createZodDto } from 'nestjs-zod';

export class PinnedFieldsDto extends createZodDto(pinnedFieldsSchema) {}
