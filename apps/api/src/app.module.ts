import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_INTERCEPTOR, APP_PIPE } from '@nestjs/core';
import { ZodSerializerInterceptor, ZodValidationPipe } from 'nestjs-zod';

import { HttpExceptionFilter } from './common/http-exception.filter';
import { validateEnv } from './config/env';
import { AuthModule } from './features/auth/auth.module';
import { MailModule } from './mail/mail.module';
import { PrismaModule } from './prisma/prisma.module';

@Module({
    imports: [
        ConfigModule.forRoot({
            isGlobal: true,
            expandVariables: true,
            envFilePath: '../../.env',
            validate: validateEnv,
        }),
        PrismaModule,
        MailModule,
        AuthModule,
    ],
    providers: [
        // Validates request bodies, queries and params against their DTOs.
        { provide: APP_PIPE, useClass: ZodValidationPipe },
        // Validates and strips responses against the DTO the route declares.
        { provide: APP_INTERCEPTOR, useClass: ZodSerializerInterceptor },
        { provide: APP_FILTER, useClass: HttpExceptionFilter },
    ],
})
export class AppModule {}
