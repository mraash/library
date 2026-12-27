import {
    type Ebook as StoredEbook,
    EbookFormat,
    type Prisma,
} from '@coorpus/prisma-client';
import type {
    AttachFileChoices,
    DefaultMetadataFieldKey,
    FileMetadataPreview,
} from '@coorpus/rest-contract';
import {
    ConflictException,
    Inject,
    Injectable,
    NotFoundException,
} from '@nestjs/common';

import { PrismaService } from '../../prisma/prisma.service';
import { FILE_STORAGE, type FileStorage } from '../../storage/file-storage';
import { writeCustomField } from '../metadata/custom-field-writes';
import type { CoverReading } from '../metadata/file-metadata/cover-image';
import type {
    FileCustomField,
    FileMetadata,
} from '../metadata/file-metadata/file-metadata';
import { FileMetadataService } from '../metadata/file-metadata/file-metadata.service';
import { StoredFileMetadataService } from '../metadata/file-metadata/stored-file-metadata.service';
import { addLanguage } from '../metadata/language-options';
import { MetadataFieldService } from '../metadata/metadata-field.service';
import { StorageUsageService } from '../storage-usage/storage-usage.service';
import { EbookCoverService } from './ebook-cover.service';
import { detectFormat } from './ebook-format';
import { uniqueSlug } from './ebook-slug';
import { ensureNotProtected } from './protected-file';

/** The file as it is stored, and what writing the kept cover into it did. */
interface FileWithCover {
    readonly data: Buffer;
    readonly coverPageAdded: boolean;
}

/**
 * Attaches a file to an empty e-book (E-10). The user first sees what the
 * file holds next to the saved metadata, then chooses, field by field and
 * for the cover, which to keep.
 */
@Injectable()
export class EbookFileService {
    public constructor(
        private readonly prisma: PrismaService,
        private readonly metadataFields: MetadataFieldService,
        private readonly fileMetadata: FileMetadataService,
        private readonly storedFiles: StoredFileMetadataService,
        private readonly covers: EbookCoverService,
        private readonly storageUsage: StorageUsageService,
        @Inject(FILE_STORAGE) private readonly files: FileStorage,
    ) {}

    /**
     * What the file holds, read without storing anything. An encrypted or
     * signed PDF is refused already here.
     */
    public async preview(
        userId: string,
        ebookId: string,
        file: Express.Multer.File,
    ): Promise<FileMetadataPreview> {
        await this.findEmpty(userId, ebookId);

        const format = detectFormat(file.originalname, file.mimetype);

        await ensureNotProtected(format.stored, file.buffer);

        const [fileMetadata, cover] = await Promise.all([
            this.fileMetadata.read(format.stored, file.buffer),
            this.fileMetadata.readCover(format.stored, file.buffer),
        ]);
        const { metadata } = await this.metadataFields.readForImport(
            userId,
            fileMetadata,
        );

        return {
            format: format.wire,

            title: metadata.title,
            authors: [...metadata.authors],
            language: metadata.language,
            publisher: [...metadata.publisher],
            year: metadata.year,
            isbn: metadata.isbn,
            series: metadata.series,
            seriesNumber: metadata.seriesNumber,
            description: metadata.description,
            tags: [...metadata.tags],
            customFields: metadata.custom.flatMap((field) =>
                field.value === null
                    ? []
                    : [{ name: field.name, value: field.value }],
            ),

            cover: coverDataUrl(cover),
        };
    }

    /**
     * Stores the file as the e-book's file and applies the choices. The
     * kept cover is read from the stored file, as on upload, so a saved
     * cover that is kept is written into the file first; the metadata that
     * results from the choices is written into it last. Organization data
     * is never touched: it is not in the file. A file the user has no
     * storage left for is refused, and so is an encrypted or signed PDF.
     */
    public async attach(
        userId: string,
        ebookId: string,
        file: Express.Multer.File,
        choices: AttachFileChoices,
    ): Promise<void> {
        const ebook = await this.findEmpty(userId, ebookId);
        const format = detectFormat(file.originalname, file.mimetype);

        await ensureNotProtected(format.stored, file.buffer);

        const { metadata, blockedCustomFields } =
            await this.metadataFields.readForImport(
                userId,
                await this.fileMetadata.read(format.stored, file.buffer),
            );
        const stored = await this.withKeptCover(
            ebook,
            format.stored,
            file.buffer,
            choices,
        );

        await this.storageUsage.ensureFits(userId, stored.data.length);

        const customWrites = await this.metadataFields.fieldsForImport(
            userId,
            chosenCustomFields(metadata.custom, choices.customFields),
        );
        const storageKey = `${userId}/${ebookId}${format.extension}`;

        await this.files.save(storageKey, stored.data);

        const coverStorageKey = await this.covers.store(
            userId,
            ebookId,
            format.stored,
            stored.data,
        );
        const title =
            choices.defaultFields.includes('title') && metadata.title !== null
                ? metadata.title
                : ebook.title;

        await this.prisma.$transaction(async (tx) => {
            await tx.ebook.update({
                where: { id: ebookId },
                data: {
                    ...fileFieldData(metadata, choices.defaultFields),
                    title,
                    slug: await uniqueSlug(tx, userId, title, ebook),
                    format: format.stored,
                    filename: file.originalname,
                    storageKey,
                    fileSizeBytes: stored.data.length,
                    coverStorageKey,
                    coverPageAdded: stored.coverPageAdded,
                    updatedAt: new Date(),
                },
            });

            if (
                metadata.language !== null &&
                choices.defaultFields.includes('language')
            ) {
                await addLanguage(tx, userId, metadata.language);
            }

            for (const write of customWrites) {
                await writeCustomField(tx, ebookId, write);
            }
        });

        if (
            ebook.coverStorageKey !== null &&
            ebook.coverStorageKey !== coverStorageKey
        ) {
            await this.files.delete(ebook.coverStorageKey);
        }

        await this.storedFiles.write([ebookId], blockedCustomFields);
    }

    /**
     * The file with the saved cover written in when that cover is kept:
     * when the user chose it, or when the file has no cover of its own.
     */
    private async withKeptCover(
        ebook: StoredEbook,
        format: EbookFormat,
        data: Buffer,
        choices: AttachFileChoices,
    ): Promise<FileWithCover> {
        if (ebook.coverStorageKey === null) {
            return { data, coverPageAdded: false };
        }

        const fileCover = await this.fileMetadata.readCover(format, data);

        if (fileCover.kind === 'found' && choices.cover === 'file') {
            return { data, coverPageAdded: false };
        }

        const placement =
            format === EbookFormat.PDF ? choices.coverPlacement : 'replace';
        const saved = await this.covers.readStored(ebook.coverStorageKey);

        return {
            data: await this.covers.writeInto(
                ebook.id,
                format,
                data,
                saved,
                placement,
            ),
            coverPageAdded: placement === 'add',
        };
    }

    /** The user's e-book, which must have no file attached yet. */
    private async findEmpty(
        userId: string,
        ebookId: string,
    ): Promise<StoredEbook> {
        const ebook = await this.prisma.ebook.findFirst({
            where: { id: ebookId, userId },
        });

        if (ebook === null) {
            throw new NotFoundException('E-book not found');
        }

        if (ebook.storageKey !== null) {
            throw new ConflictException('This e-book already has a file');
        }

        return ebook;
    }
}

function coverDataUrl(reading: CoverReading): string | null {
    return reading.kind === 'found'
        ? `data:${reading.cover.type.mediaType};base64,${reading.cover.data.toString('base64')}`
        : null;
}

/** The file's named fields the user chose, matched by name ignoring case. */
function chosenCustomFields(
    fields: readonly FileCustomField[],
    chosenNames: readonly string[],
): FileCustomField[] {
    const chosen = new Set(chosenNames.map((name) => name.toLowerCase()));

    return fields.filter((field) => chosen.has(field.name.toLowerCase()));
}

/**
 * The default fields that take the file's value, other than the title,
 * which also moves the slug. A field the file has no value in keeps the
 * saved value.
 */
function fileFieldData(
    metadata: FileMetadata,
    keys: readonly DefaultMetadataFieldKey[],
): Prisma.EbookUpdateInput {
    let data: Prisma.EbookUpdateInput = {};

    for (const key of keys) {
        data = { ...data, ...fileFieldValue(metadata, key) };
    }

    return data;
}

function fileFieldValue(
    metadata: FileMetadata,
    key: DefaultMetadataFieldKey,
): Prisma.EbookUpdateInput {
    switch (key) {
        case 'title':
            return {};
        case 'authors':
            return metadata.authors.length === 0
                ? {}
                : { authors: [...metadata.authors] };
        case 'language':
            return metadata.language === null
                ? {}
                : { language: metadata.language };
        case 'publisher':
            return metadata.publisher.length === 0
                ? {}
                : { publisher: [...metadata.publisher] };
        case 'year':
            return metadata.year === null ? {} : { year: metadata.year };
        case 'isbn':
            return metadata.isbn === null ? {} : { isbn: metadata.isbn };
        case 'series':
            return metadata.series === null ? {} : { series: metadata.series };
        case 'seriesNumber':
            return metadata.seriesNumber === null
                ? {}
                : { seriesNumber: metadata.seriesNumber };
        case 'description':
            return metadata.description === null
                ? {}
                : { description: metadata.description };
        case 'tags':
            return metadata.tags.length === 0
                ? {}
                : { tags: [...metadata.tags] };
    }
}
