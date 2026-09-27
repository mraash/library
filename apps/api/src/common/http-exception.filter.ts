import {
    type ArgumentsHost,
    Catch,
    HttpException,
    Logger,
} from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import { ZodSerializationException } from 'nestjs-zod';
import { ZodError } from 'zod';

/**
 * A response that does not match its DTO is wrapped in a
 * ZodSerializationException and reaches the client as a bare 500. Log the Zod
 * issues so the mismatch between a service and its contract stays visible.
 */
@Catch(HttpException)
export class HttpExceptionFilter extends BaseExceptionFilter {
    private readonly logger = new Logger(HttpExceptionFilter.name);

    public override catch(exception: HttpException, host: ArgumentsHost): void {
        if (exception instanceof ZodSerializationException) {
            const zodError = exception.getZodError();

            if (zodError instanceof ZodError) {
                this.logger.error(
                    `Response does not match its DTO: ${zodError.message}`,
                );
            }
        }

        super.catch(exception, host);
    }
}
