import { buffer as readStream } from 'node:stream/consumers';

import { Inject, Injectable, Logger } from '@nestjs/common';

import { PrismaService } from '../../../prisma/prisma.service';
import { FILE_STORAGE, type FileStorage } from '../../../storage/file-storage';
import { toFileMetadata } from '../../ebook/ebook-file-metadata';
import { EBOOK_INCLUDE } from '../../ebook/ebook-response';
import { EbookFileLock } from './ebook-file-lock';
import type { FileMetadata } from './file-metadata';
import { FileMetadataService } from './file-metadata.service';

/**
 * Brings the stored files in line with the metadata in the database. Called
 * once a metadata change is committed.
 */
@Injectable()
export class StoredFileMetadataService {
    private readonly logger = new Logger(StoredFileMetadataService.name);

    public constructor(
        private readonly prisma: PrismaService,
        private readonly fileMetadata: FileMetadataService,
        private readonly lock: EbookFileLock,
        @Inject(FILE_STORAGE) private readonly files: FileStorage,
    ) {}

    /**
     * Writes the current metadata of each e-book into its stored file; an
     * e-book without a file is skipped. The files are handled one at a time,
     * so one file is in memory at once.
     *
     * The change is already saved by now, so a file that cannot be written
     * fails nothing: it is logged, and the next change or download writes
     * all the metadata again.
     *
     * `removedCustomField` names a custom field that no longer exists under
     * that name, to take out of the files.
     */
    public async write(
        ebookIds: readonly string[],
        removedCustomField: string | null = null,
    ): Promise<void> {
        for (const ebookId of ebookIds) {
            try {
                await this.lock.run(ebookId, () =>
                    this.writeOne(ebookId, removedCustomField),
                );
            } catch (error) {
                this.logger.error(
                    `Could not update the file of e-book ${ebookId}: ${
                        error instanceof Error ? error.message : String(error)
                    }`,
                );
            }
        }
    }

    private async writeOne(
        ebookId: string,
        removedCustomField: string | null,
    ): Promise<void> {
        // Read under the lock, so the last write has the latest metadata.
        const ebook = await this.prisma.ebook.findUnique({
            where: { id: ebookId },
            include: EBOOK_INCLUDE,
        });

        if (ebook === null) {
            return;
        }

        if (ebook.storageKey === null || ebook.format === null) {
            return;
        }

        const customFields = await this.prisma.metadataField.findMany({
            where: { userId: ebook.userId },
        });
        const metadata = toFileMetadata(
            ebook,
            new Map(customFields.map((field) => [field.id, field])),
        );
        const stored = await readStream(
            await this.files.read(ebook.storageKey),
        );
        const changed = await this.fileMetadata.write(
            ebook.format,
            stored,
            withoutCustomField(metadata, removedCustomField),
        );

        if (changed.equals(stored)) {
            return;
        }

        await this.files.save(ebook.storageKey, changed);
        // updateMany, as the e-book may have been deleted meanwhile.
        await this.prisma.ebook.updateMany({
            where: { id: ebookId },
            // The metadata change has already set the e-book's time.
            data: {
                fileSizeBytes: changed.length,
                updatedAt: ebook.updatedAt,
            },
        });
    }
}

/** Has the field removed from the file, unless a field has the name again. */
function withoutCustomField(
    metadata: FileMetadata,
    name: string | null,
): FileMetadata {
    if (name === null || metadata.custom.some((field) => field.name === name)) {
        return metadata;
    }

    return { ...metadata, custom: [...metadata.custom, { name, value: null }] };
}
