import { helloMessageSchema } from '@coorpus/rest-contract';
import { createZodDto } from 'nestjs-zod';

/**
 * Temporary DTO used to verify the full stack: database, API and client.
 * Remove it together with the HelloMessage model once the skeleton is proven.
 */
export class HelloMessageDto extends createZodDto(helloMessageSchema) {}
