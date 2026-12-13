import 'reflect-metadata';

import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';

import { AppModule } from '../app.module';
import { EbookCoverService } from '../features/ebook/ebook-cover.service';

/**
 * Reads the cover images of e-books uploaded before covers were read on
 * upload. Safe to run again: e-books that already have a cover are skipped.
 */
async function extractCovers(): Promise<void> {
    const app = await NestFactory.createApplicationContext(AppModule);

    try {
        const result = await app.get(EbookCoverService).extractMissing();

        new Logger('ExtractCovers').log(
            `Checked ${String(result.checked)} e-books: ` +
                `${String(result.stored)} covers stored, ` +
                `${String(result.withoutCover)} files hold no cover, ` +
                `${String(result.unparsable)} files could not be parsed, ` +
                `${String(result.unreadable)} files could not be read`,
        );
    } finally {
        await app.close();
    }
}

void extractCovers();
