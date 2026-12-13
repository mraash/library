import { buffer as readStream } from 'node:stream/consumers';

import type { EbookFormat } from '@coorpus/prisma-client';
import { Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';

import { PrismaService } from '../../prisma/prisma.service';
import { FILE_STORAGE, type FileStorage } from '../../storage/file-storage';
import {
    type CoverImage,
    detectCoverImageType,
} from '../metadata/file-metadata/cover-image';
import { FileMetadataService } from '../metadata/file-metadata/file-metadata.service';

export interface CoverExtractionResult {
    /** E-books with a file and no cover yet. */
    readonly checked: number;
    /** Of those, the e-books a cover was found and stored for. */
    readonly stored: number;
    /** Of those, the e-books whose file holds no cover image. */
    readonly withoutCover: number;
    /** Of those, the e-books whose file could not be parsed. */
    readonly unparsable: number;
    /** Of those, the e-books whose file could not be read from storage. */
    readonly unreadable: number;
}

/**
 * The cover image of an e-book: read from its file once, on upload, and
 * stored beside the file, so the catalog never opens e-book files to show it.
 */
@Injectable()
export class EbookCoverService {
    private readonly logger = new Logger(EbookCoverService.name);

    public constructor(
        private readonly prisma: PrismaService,
        private readonly fileMetadata: FileMetadataService,
        @Inject(FILE_STORAGE) private readonly files: FileStorage,
    ) {}

    /**
     * Stores the cover image the file holds. Returns its storage key, or
     * null when the file holds no cover image.
     */
    public async store(
        userId: string,
        ebookId: string,
        format: EbookFormat,
        data: Buffer,
    ): Promise<string | null> {
        const reading = await this.fileMetadata.readCover(format, data);

        return reading.kind === 'found'
            ? this.save(userId, ebookId, reading.cover)
            : null;
    }

    public async read(userId: string, ebookId: string): Promise<CoverImage> {
        const ebook = await this.prisma.ebook.findFirst({
            where: { id: ebookId, userId },
            select: { coverStorageKey: true },
        });

        if (ebook === null) {
            throw new NotFoundException('E-book not found');
        }

        if (ebook.coverStorageKey === null) {
            throw new NotFoundException('This e-book has no cover image');
        }

        const data = await readStream(
            await this.files.read(ebook.coverStorageKey),
        );
        const type = detectCoverImageType(data);

        if (type === null) {
            // Only images that passed this check are ever stored.
            throw new Error(
                `The stored cover is not an image: ${ebook.coverStorageKey}`,
            );
        }

        return { data, type };
    }

    /**
     * Reads the covers of e-books stored before covers were read on upload.
     * E-books are handled one at a time, so one file is in memory at once;
     * running it again only rereads the files that hold no cover. A file
     * that cannot be read or parsed is skipped, so one bad file stops
     * nothing.
     */
    public async extractMissing(): Promise<CoverExtractionResult> {
        const ebooks = await this.prisma.ebook.findMany({
            where: {
                coverStorageKey: null,
                storageKey: { not: null },
                format: { not: null },
            },
            select: {
                id: true,
                userId: true,
                storageKey: true,
                format: true,
                updatedAt: true,
            },
            orderBy: { createdAt: 'asc' },
        });
        let stored = 0;
        let withoutCover = 0;
        let unparsable = 0;
        let unreadable = 0;

        for (const ebook of ebooks) {
            if (ebook.storageKey === null || ebook.format === null) {
                continue;
            }

            let data: Buffer;

            try {
                data = await readStream(
                    await this.files.read(ebook.storageKey),
                );
            } catch (error) {
                this.logger.warn(
                    `Could not read the file of e-book ${ebook.id}: ${
                        error instanceof Error ? error.message : String(error)
                    }`,
                );
                unreadable += 1;
                continue;
            }

            const reading = await this.fileMetadata.readCover(
                ebook.format,
                data,
            );

            if (reading.kind === 'unparsable') {
                unparsable += 1;
                continue;
            }

            if (reading.kind === 'none') {
                withoutCover += 1;
                continue;
            }

            const coverStorageKey = await this.save(
                ebook.userId,
                ebook.id,
                reading.cover,
            );
            // updateMany, as the e-book may have been deleted meanwhile.
            const { count } = await this.prisma.ebook.updateMany({
                where: { id: ebook.id },
                // The user changed nothing, so the e-book keeps its time.
                data: { coverStorageKey, updatedAt: ebook.updatedAt },
            });

            if (count === 0) {
                // No e-book is left to own the cover just stored.
                await this.files.delete(coverStorageKey);
                continue;
            }

            stored += 1;
        }

        return {
            checked: ebooks.length,
            stored,
            withoutCover,
            unparsable,
            unreadable,
        };
    }

    /** Stores the cover image and returns its storage key. */
    private async save(
        userId: string,
        ebookId: string,
        cover: CoverImage,
    ): Promise<string> {
        const storageKey = `${userId}/${ebookId}-cover${cover.type.extension}`;

        await this.files.save(storageKey, cover.data);

        return storageKey;
    }
}
