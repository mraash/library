import { randomUUID } from 'node:crypto';
import { buffer as readStream } from 'node:stream/consumers';

import type {
    Ebook as StoredEbook,
    EbookFormat,
    Prisma,
} from '@coorpus/prisma-client';
import type {
    CreateEmptyEbookRequest,
    Ebook as EbookResponse,
    EbookListQuery,
    EbookListResponse,
    UpdateEbookRequest,
} from '@coorpus/rest-contract';
import {
    BadRequestException,
    Inject,
    Injectable,
    NotFoundException,
} from '@nestjs/common';

import { PrismaService } from '../../prisma/prisma.service';
import { FILE_STORAGE, type FileStorage } from '../../storage/file-storage';
import {
    type CustomFieldWrite,
    resolveCustomFieldChange,
    writeCustomField,
} from '../metadata/custom-field-writes';
import { EbookFileLock } from '../metadata/file-metadata/ebook-file-lock';
import { FileMetadataService } from '../metadata/file-metadata/file-metadata.service';
import { StoredFileMetadataService } from '../metadata/file-metadata/stored-file-metadata.service';
import { addLanguage } from '../metadata/language-options';
import { uniqueItems } from '../metadata/list-items';
import { MetadataFieldService } from '../metadata/metadata-field.service';
import { CategoryService } from '../organization/category.service';
import { StatusService } from '../organization/status.service';
import { StorageUsageService } from '../storage-usage/storage-usage.service';
import { EbookCoverService } from './ebook-cover.service';
import { toFileMetadata } from './ebook-file-metadata';
import { detectFormat, formatInfoForStored } from './ebook-format';
import { ebookOrderSql, ebookWhereSql } from './ebook-query';
import {
    EBOOK_INCLUDE,
    type EbookWithValues,
    toEbookResponse,
} from './ebook-response';
import { uniqueSlug } from './ebook-slug';
import { ensureNotProtected } from './protected-file';

@Injectable()
export class EbookService {
    public constructor(
        private readonly prisma: PrismaService,
        private readonly metadataFields: MetadataFieldService,
        private readonly fileMetadata: FileMetadataService,
        private readonly storedFiles: StoredFileMetadataService,
        private readonly fileLock: EbookFileLock,
        private readonly categories: CategoryService,
        private readonly statuses: StatusService,
        private readonly covers: EbookCoverService,
        private readonly storageUsage: StorageUsageService,
        @Inject(FILE_STORAGE) private readonly files: FileStorage,
    ) {}

    /**
     * Creates an e-book from an uploaded file, taking its metadata from the
     * file. Custom fields the file holds go to the user's fields of the same
     * name, which are created when missing, and so does the cover image. Its
     * language joins the user's languages.
     * What the file holds in blocked fields is deleted from it.
     * The e-book gets the user's default status. A file the user has no
     * storage left for is refused, and so is an encrypted or signed PDF.
     */
    public async create(
        userId: string,
        file: Express.Multer.File,
        titleOverride: string | undefined,
    ): Promise<EbookResponse> {
        const format = detectFormat(file.originalname, file.mimetype);

        await this.storageUsage.ensureFits(userId, file.size);
        await ensureNotProtected(format.stored, file.buffer);

        const id = randomUUID();
        const storageKey = `${userId}/${id}${format.extension}`;

        const { metadata, hasBlockedFields, blockedCustomFields } =
            await this.metadataFields.readForImport(
                userId,
                await this.fileMetadata.read(format.stored, file.buffer),
            );
        const customWrites = await this.metadataFields.fieldsForImport(
            userId,
            metadata.custom,
        );
        const { defaultStatusId } = await this.prisma.user.findUniqueOrThrow({
            where: { id: userId },
            select: { defaultStatusId: true },
        });

        await this.files.save(storageKey, file.buffer);

        const coverStorageKey = await this.covers.store(
            userId,
            id,
            format.stored,
            file.buffer,
        );

        const title =
            titleOverride ??
            metadata.title ??
            titleFromFilename(file.originalname);

        await this.prisma.$transaction(async (tx) => {
            await tx.ebook.create({
                data: {
                    id,
                    userId,
                    title,
                    slug: await uniqueSlug(tx, userId, title, null),
                    authors: [...metadata.authors],
                    language: metadata.language,
                    publisher: [...metadata.publisher],
                    year: metadata.year,
                    isbn: metadata.isbn,
                    series: metadata.series,
                    seriesNumber: metadata.seriesNumber,
                    description: metadata.description,
                    tags: [...metadata.tags],
                    format: format.stored,
                    filename: file.originalname,
                    storageKey,
                    fileSizeBytes: file.size,
                    coverStorageKey,
                    statusId: defaultStatusId,
                },
            });

            if (metadata.language !== null) {
                await addLanguage(tx, userId, metadata.language);
            }

            for (const write of customWrites) {
                await writeCustomField(tx, id, write);
            }
        });

        if (hasBlockedFields) {
            await this.storedFiles.write([id], blockedCustomFields);
        }

        return this.findOne(userId, id);
    }

    /**
     * Creates an e-book with no file attached (E-06), with the metadata and
     * organization the request sets. Without a status in the request, the
     * e-book gets the user's default one.
     */
    public async createEmpty(
        userId: string,
        request: CreateEmptyEbookRequest,
    ): Promise<EbookResponse> {
        const id = randomUUID();

        await this.assertLanguageListed(userId, request);

        const customWrites = await this.customWrites(userId, request);
        const organizationData = await this.organizationData(userId, request);
        const { defaultStatusId } = await this.prisma.user.findUniqueOrThrow({
            where: { id: userId },
            select: { defaultStatusId: true },
        });

        await this.prisma.$transaction(async (tx) => {
            await tx.ebook.create({
                data: {
                    id,
                    userId,
                    title: request.title,
                    slug: await uniqueSlug(tx, userId, request.title, null),
                    statusId: defaultStatusId,
                },
            });
            // The rest is set as an update sets it, checked the same way.
            await tx.ebook.update({
                where: { id },
                data: { ...defaultFieldData(request), ...organizationData },
            });

            for (const write of customWrites) {
                await writeCustomField(tx, id, write);
            }
        });

        return this.findOne(userId, id);
    }

    public async findMany(
        userId: string,
        query: EbookListQuery,
    ): Promise<EbookListResponse> {
        const [customFields, aliases] = await Promise.all([
            this.metadataFields.findCustomFields(userId),
            this.metadataFields.findAliases(userId),
        ]);
        const where = ebookWhereSql(
            userId,
            query.search,
            query.filters ?? [],
            customFields,
            aliases,
        );
        const orderBy = ebookOrderSql(
            query.sortBy,
            query.sortDir,
            customFields,
        );

        const [idRows, countRows] = await Promise.all([
            this.prisma.$queryRaw<{ id: string }[]>`
                SELECT e."id" FROM "ebooks" e
                WHERE ${where}
                ORDER BY ${orderBy}
                LIMIT ${query.pageSize}
                OFFSET ${(query.page - 1) * query.pageSize}`,
            this.prisma.$queryRaw<{ total: number }[]>`
                SELECT count(*)::int AS "total" FROM "ebooks" e
                WHERE ${where}`,
        ]);

        const ids = idRows.map((row) => row.id);
        const rows = await this.prisma.ebook.findMany({
            where: { id: { in: ids } },
            include: EBOOK_INCLUDE,
        });
        const rowById = new Map(rows.map((row) => [row.id, row]));

        return {
            items: ids
                .map((id) => rowById.get(id))
                .filter((row) => row !== undefined)
                .map(toEbookResponse),
            total: countRows[0]?.total ?? 0,
            page: query.page,
            pageSize: query.pageSize,
        };
    }

    public async findOne(userId: string, id: string): Promise<EbookResponse> {
        return toEbookResponse(await this.findOwned(userId, id));
    }

    public async findBySlug(
        userId: string,
        slug: string,
    ): Promise<EbookResponse> {
        const ebook = await this.prisma.ebook.findUnique({
            where: { userId_slug: { userId, slug } },
            include: EBOOK_INCLUDE,
        });

        if (ebook === null) {
            throw new NotFoundException('E-book not found');
        }

        return toEbookResponse(ebook);
    }

    /**
     * Makes a slug from the title of every e-book that still has its id as
     * the slug, as e-books created before slugs existed do. Returns how many
     * e-books got one.
     */
    public async generateMissingSlugs(): Promise<number> {
        const ebooks = await this.prisma.$queryRaw<
            {
                id: string;
                userId: string;
                title: string;
                slug: string;
                updatedAt: Date;
            }[]
        >`
            SELECT "id", "user_id" AS "userId", "title", "slug",
                "updated_at" AS "updatedAt"
            FROM "ebooks"
            WHERE "slug" = "id"::text
            ORDER BY "created_at", "id"`;

        for (const ebook of ebooks) {
            await this.prisma.$transaction(async (tx) => {
                await tx.ebook.update({
                    where: { id: ebook.id },
                    data: {
                        slug: await uniqueSlug(
                            tx,
                            ebook.userId,
                            ebook.title,
                            ebook,
                        ),
                        // The e-book's own data does not change.
                        updatedAt: ebook.updatedAt,
                    },
                });
            });
        }

        return ebooks.length;
    }

    /** Changed metadata is written into the e-book's stored file too. */
    public async update(
        userId: string,
        id: string,
        request: UpdateEbookRequest,
    ): Promise<EbookResponse> {
        const ebook = await this.findOwned(userId, id);

        await this.assertLanguageListed(userId, request);

        const customWrites = await this.customWrites(userId, request);
        const organizationData = await this.organizationData(userId, request);

        await this.prisma.$transaction(async (tx) => {
            await tx.ebook.update({
                where: { id },
                // Custom fields live in other rows; the e-book changes anyway.
                data: {
                    ...defaultFieldData(request),
                    ...(request.title !== undefined
                        ? {
                              slug: await uniqueSlug(
                                  tx,
                                  userId,
                                  request.title,
                                  ebook,
                              ),
                          }
                        : {}),
                    ...organizationData,
                    ...filenameData(ebook.format, request.filename),
                    updatedAt: new Date(),
                },
            });

            for (const write of customWrites) {
                await writeCustomField(tx, id, write);
            }
        });

        if (changesMetadata(request)) {
            await this.storedFiles.write([id]);
        }

        return this.findOne(userId, id);
    }

    public remove(userId: string, id: string): Promise<void> {
        return this.fileLock.run(id, async () => {
            await this.removeWithFiles(await this.findOwned(userId, id));
        });
    }

    /**
     * Deletes the e-books one after another. An id the user has no e-book
     * with is skipped, so repeating a request that failed midway finishes it.
     */
    public async removeMany(
        userId: string,
        ids: readonly string[],
    ): Promise<void> {
        for (const id of ids) {
            await this.fileLock.run(id, async () => {
                const ebook = await this.prisma.ebook.findFirst({
                    where: { id, userId },
                });

                if (ebook !== null) {
                    await this.removeWithFiles(ebook);
                }
            });
        }
    }

    /** Called with the e-book's file lock held. */
    private async removeWithFiles(ebook: StoredEbook): Promise<void> {
        if (ebook.storageKey !== null) {
            await this.files.delete(ebook.storageKey);
        }

        if (ebook.coverStorageKey !== null) {
            await this.files.delete(ebook.coverStorageKey);
        }

        await this.prisma.ebook.delete({ where: { id: ebook.id } });
    }

    /** The e-book's file, with the e-book's current metadata written in. */
    public async readFile(
        userId: string,
        id: string,
    ): Promise<{ ebook: EbookWithValues; data: Buffer }> {
        const ebook = await this.findOwned(userId, id);

        return { ebook, data: await this.fileWithMetadata(userId, ebook) };
    }

    /**
     * The stored file with the metadata written in. A metadata change is
     * written into the stored file as it is made; writing it in here as well
     * covers the files that were changed before that was so, or that could
     * not be written at the time.
     */
    public async fileWithMetadata(
        userId: string,
        ebook: EbookWithValues,
    ): Promise<Buffer> {
        if (ebook.storageKey === null || ebook.format === null) {
            throw new NotFoundException('This e-book has no file attached');
        }

        const [stored, customFields] = await Promise.all([
            this.files.read(ebook.storageKey).then(readStream),
            this.metadataFields.findCustomFields(userId),
        ]);

        return this.fileMetadata.write(
            ebook.format,
            stored,
            toFileMetadata(ebook, customFields),
        );
    }

    /** All rows must belong to the user and exist, or the whole request fails. */
    public async findManyOwned(
        userId: string,
        ids: string[],
    ): Promise<EbookWithValues[]> {
        const ebooks = await this.prisma.ebook.findMany({
            where: { id: { in: ids }, userId },
            include: EBOOK_INCLUDE,
        });

        if (ebooks.length !== ids.length) {
            throw new NotFoundException('One or more e-books were not found');
        }

        return ebooks;
    }

    private async assertLanguageListed(
        userId: string,
        { language }: Pick<UpdateEbookRequest, 'language'>,
    ): Promise<void> {
        if (language !== undefined && language !== null) {
            await this.metadataFields.assertLanguageListed(userId, language);
        }
    }

    /** The custom field changes of the request, checked against the fields. */
    private async customWrites(
        userId: string,
        request: Pick<UpdateEbookRequest, 'customFields'>,
    ): Promise<CustomFieldWrite[]> {
        const customFields = await this.metadataFields.findCustomFields(userId);

        return (request.customFields ?? []).map((change) =>
            resolveCustomFieldChange(change, customFields),
        );
    }

    /** The category and status the request sets, once checked as the user's. */
    private async organizationData(
        userId: string,
        request: Pick<UpdateEbookRequest, 'categoryId' | 'statusId'>,
    ): Promise<Prisma.EbookUpdateInput> {
        let data: Prisma.EbookUpdateInput = {};

        if (request.categoryId === null) {
            data = { ...data, category: { disconnect: true } };
        } else if (request.categoryId !== undefined) {
            await this.categories.findOwned(userId, request.categoryId);
            data = {
                ...data,
                category: { connect: { id: request.categoryId } },
            };
        }

        if (request.statusId === null) {
            data = { ...data, status: { disconnect: true } };
        } else if (request.statusId !== undefined) {
            await this.statuses.findOwned(userId, request.statusId);
            data = { ...data, status: { connect: { id: request.statusId } } };
        }

        return data;
    }

    private async findOwned(
        userId: string,
        id: string,
    ): Promise<EbookWithValues> {
        const ebook = await this.prisma.ebook.findFirst({
            where: { id, userId },
            include: EBOOK_INCLUDE,
        });

        if (ebook === null) {
            throw new NotFoundException('E-book not found');
        }

        return ebook;
    }
}

/**
 * Whether the request sets anything a file holds: organization data and the
 * file's name are not in it.
 */
function changesMetadata(request: UpdateEbookRequest): boolean {
    return (
        Object.keys(defaultFieldData(request)).length > 0 ||
        (request.customFields ?? []).length > 0
    );
}

/**
 * The new file name, once checked against the file it names: only a file
 * has a name, and the name keeps the extension of the file's format.
 */
function filenameData(
    format: EbookFormat | null,
    filename: string | undefined,
): Prisma.EbookUpdateInput {
    if (filename === undefined) {
        return {};
    }

    if (format === null) {
        throw new BadRequestException('This e-book has no file to rename');
    }

    const { extension } = formatInfoForStored(format);
    const stem = filename.slice(0, filename.length - extension.length);

    if (!filename.toLowerCase().endsWith(extension) || stem.trim() === '') {
        throw new BadRequestException(
            `The file name must be a name followed by ${extension}`,
        );
    }

    return { filename };
}

function titleFromFilename(filename: string): string {
    const lastDot = filename.lastIndexOf('.');

    return lastDot <= 0 ? filename : filename.slice(0, lastDot);
}

/** The default fields the request sets; absent ones stay as they are. */
function defaultFieldData(
    request: Omit<UpdateEbookRequest, 'customFields' | 'filename'>,
): Prisma.EbookUpdateInput {
    return {
        ...(request.title !== undefined ? { title: request.title } : {}),
        ...(request.authors !== undefined
            ? { authors: uniqueItems(request.authors) }
            : {}),
        ...(request.language !== undefined
            ? { language: request.language }
            : {}),
        ...(request.publisher !== undefined
            ? { publisher: uniqueItems(request.publisher) }
            : {}),
        ...(request.year !== undefined ? { year: request.year } : {}),
        ...(request.isbn !== undefined ? { isbn: request.isbn } : {}),
        ...(request.series !== undefined ? { series: request.series } : {}),
        ...(request.seriesNumber !== undefined
            ? { seriesNumber: request.seriesNumber }
            : {}),
        ...(request.description !== undefined
            ? { description: request.description }
            : {}),
        ...(request.tags !== undefined
            ? { tags: uniqueItems(request.tags) }
            : {}),
    };
}
