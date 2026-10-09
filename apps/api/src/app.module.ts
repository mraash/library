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
import { MailModule } from './mail/mail.module';
import { PrismaModule } from './prisma/prisma.module';
import { StorageModule } from './storage/storage.module';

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
                throttlers: [{ ttl: seconds(60), limit: 20 }],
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
