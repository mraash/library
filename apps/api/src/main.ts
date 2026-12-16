import 'reflect-metadata';

import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { cleanupOpenApiDoc } from 'nestjs-zod';

import { AppModule } from './app.module';
import type { Env } from './config/env';

const OPENAPI_PATH = 'api-docs';

async function bootstrap(): Promise<void> {
    const app = await NestFactory.create<NestExpressApplication>(AppModule);
    const config = app.get<ConfigService<Env, true>>(ConfigService);

    // The per-IP throttling reads request.ip, which is the proxy's address
    // unless Express is told how many proxies to look through.
    app.set('trust proxy', config.get('TRUST_PROXY_HOPS', { infer: true }));

    app.enableCors({
        origin: config.get('WEB_ORIGIN', { infer: true }),
        // The web client names a downloaded file from this header.
        exposedHeaders: ['Content-Disposition'],
    });

    // The shared contract lives in @coorpus/rest-contract, so the OpenAPI UI
    // is a development aid rather than something production has to serve.
    if (config.get('NODE_ENV', { infer: true }) !== 'production') {
        const document = SwaggerModule.createDocument(
            app,
            new DocumentBuilder()
                .setTitle('Coorpus API')
                .setVersion('0.0.1')
                .addBearerAuth()
                .build(),
        );

        SwaggerModule.setup(OPENAPI_PATH, app, cleanupOpenApiDoc(document));
    }

    await app.listen(config.get('API_PORT', { infer: true }));
}

void bootstrap();
