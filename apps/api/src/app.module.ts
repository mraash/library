import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR, APP_PIPE } from '@nestjs/core';
import { seconds, ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { ZodSerializerInterceptor, ZodValidationPipe } from 'nestjs-zod';

import { HttpExceptionFilter } from './common/http-exception.filter';
import type { Env } from './config/env';
import { validateEnv } from './config/env';
import { AuthModule } from './features/auth/auth.module';
import { EbookModule } from './features/ebook/ebook.module';
import { OrganizationModule } from './features/organization/organization.module';
import { StorageUsageModule } from './features/storage-usage/storage-usage.module';
import { MailModule } from './mail/mail.module';
import { PrismaModule } from './prisma/prisma.module';
import { StorageModule } from './storage/storage.module';

/**
 * Requests one IP may make in a minute, unless the route sets its own cap.
 * The catalog fetches every visible cover with a request of its own, up to a
 * full page of e-books at once, so the cap stops a flood without cutting off
 * a client that browses its library.
 */
const REQUESTS_PER_MINUTE = 600;

@Module({
    imports: [
        ConfigModule.forRoot({
            isGlobal: true,
            expandVariables: true,
            envFilePath: '../../.env',
            validate: validateEnv,
        }),
        ThrottlerModule.forRootAsync({
            inject: [ConfigService],
            useFactory: (config: ConfigService<Env, true>) => ({
                throttlers: [{ ttl: seconds(60), limit: REQUESTS_PER_MINUTE }],
                // Tests fire requests faster than any real client would.
                skipIf: () =>
                    config.get('NODE_ENV', { infer: true }) === 'test',
            }),
        }),
        PrismaModule,
        StorageModule,
        MailModule,
        AuthModule,
        EbookModule,
        OrganizationModule,
        StorageUsageModule,
    ],
    providers: [
        // Validates request bodies, queries and params against their DTOs.
        { provide: APP_PIPE, useClass: ZodValidationPipe },
        // Validates and strips responses against the DTO the route declares.
        { provide: APP_INTERCEPTOR, useClass: ZodSerializerInterceptor },
        { provide: APP_FILTER, useClass: HttpExceptionFilter },
        // Caps requests per IP; routes that need a tighter cap set their own.
        { provide: APP_GUARD, useClass: ThrottlerGuard },
    ],
})
export class AppModule {}
