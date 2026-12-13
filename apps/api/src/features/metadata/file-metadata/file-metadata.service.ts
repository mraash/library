import { EbookFormat } from '@coorpus/prisma-client';
import type { CoverPlacement } from '@coorpus/rest-contract';
import { Injectable, Logger } from '@nestjs/common';

import {
    type CoverImage,
    type CoverReading,
    detectCoverImageType,
} from './cover-image';
import { EpubMetadataHandler } from './epub-metadata';
import { Fb2MetadataHandler } from './fb2-metadata';
import {
    EMPTY_FILE_METADATA,
    type FileMetadata,
    type FileMetadataHandler,
} from './file-metadata';
import { PdfMetadataHandler } from './pdf-metadata';

/**
 * Reads and writes the metadata inside e-book files. A file the handler
 * cannot make sense of is never an error for the caller: reading yields no
 * metadata, writing yields the file unchanged. Only a cover change, which
 * the user asked for, fails when the file cannot take it.
 */
@Injectable()
export class FileMetadataService {
    private readonly logger = new Logger(FileMetadataService.name);

    private readonly handlers: Readonly<
        Record<EbookFormat, FileMetadataHandler>
    > = {
        [EbookFormat.PDF]: new PdfMetadataHandler(),
        [EbookFormat.EPUB]: new EpubMetadataHandler(),
        [EbookFormat.FB2]: new Fb2MetadataHandler(),
    };

    public async read(
        format: EbookFormat,
        data: Buffer,
    ): Promise<FileMetadata> {
        try {
            return await this.handlers[format].read(data);
        } catch (error) {
            this.logger.warn(
                `Could not read ${format} metadata: ${errorMessage(error)}`,
            );

            return EMPTY_FILE_METADATA;
        }
    }

    public async readCover(
        format: EbookFormat,
        data: Buffer,
    ): Promise<CoverReading> {
        let cover: Buffer | null;

        try {
            cover = await this.handlers[format].readCover(data);
        } catch (error) {
            this.logger.warn(
                `Could not read ${format} cover: ${errorMessage(error)}`,
            );

            return { kind: 'unparsable' };
        }

        const type = cover === null ? null : detectCoverImageType(cover);

        return cover === null || type === null
            ? { kind: 'none' }
            : { kind: 'found', cover: { data: cover, type } };
    }

    public async write(
        format: EbookFormat,
        data: Buffer,
        metadata: FileMetadata,
    ): Promise<Buffer> {
        try {
            return await this.handlers[format].write(data, metadata);
        } catch (error) {
            this.logger.warn(
                `Could not write ${format} metadata: ${errorMessage(error)}`,
            );

            return data;
        }
    }

    /** The file with a new cover; throws when the file cannot take it. */
    public writeCover(
        format: EbookFormat,
        data: Buffer,
        cover: CoverImage,
        placement: CoverPlacement,
    ): Promise<Buffer> {
        return this.handlers[format].writeCover(data, cover, placement);
    }
}

function errorMessage(error: unknown): string {
    return error instanceof Error ? error.message : String(error);
}
