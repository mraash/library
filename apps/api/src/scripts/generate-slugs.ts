import 'reflect-metadata';

import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';

import { AppModule } from '../app.module';
import { EbookService } from '../features/ebook/ebook.service';

/**
 * Makes slugs from the titles of e-books created before slugs existed,
 * which have their id as the slug. Safe to run again: e-books that already
 * have a slug made from the title are skipped.
 */
async function generateSlugs(): Promise<void> {
    const app = await NestFactory.createApplicationContext(AppModule);

    try {
        const count = await app.get(EbookService).generateMissingSlugs();

        new Logger('GenerateSlugs').log(
            `Made slugs for ${String(count)} e-books`,
        );
    } finally {
        await app.close();
    }
}

void generateSlugs();
