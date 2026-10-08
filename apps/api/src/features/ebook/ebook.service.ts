import { randomUUID } from 'node:crypto';
import type { Readable } from 'node:stream';

import { type Ebook, Prisma } from '@coorpus/prisma-client';
import type {
    Ebook as EbookResponse,
    EbookListQuery,
    EbookListResponse,
    UpdateEbookRequest,
} from '@coorpus/rest-contract';
import { Inject, Injectable, NotFoundException } from '@nestjs/common';

import { PrismaService } from '../../prisma/prisma.service';
import { FILE_STORAGE, type FileStorage } from '../../storage/file-storage';
import {
    resolveCustomFieldChange,
    writeCustomField,
} from '../metadata/custom-field-writes';
import { uniqueItems } from '../metadata/list-items';
import { MetadataFieldService } from '../metadata/metadata-field.service';
import { detectFormat } from './ebook-format';
import { ebookOrderSql, ebookWhereSql } from './ebook-query';
import {
    EBOOK_INCLUDE,
    type EbookWithValues,
    toEbookResponse,
} from './ebook-response';

@Injectable()
export class EbookService {
    public constructor(
        private readonly prisma: PrismaService,
        private readonly metadataFields: MetadataFieldService,
        @Inject(FILE_STORAGE) private readonly files: FileStorage,
    ) {}

    public async create(
        userId: string,
        file: Express.Multer.File,
        titleOverride: string | undefined,
    ): Promise<EbookResponse> {
        const format = detectFormat(file.originalname, file.mimetype);
        const id = randomUUID();
        const storageKey = `${userId}/${id}${format.extension}`;

        await this.files.save(storageKey, file.buffer);

        const created = await this.prisma.ebook.create({
            data: {
                id,
                userId,
                title: titleOverride ?? titleFromFilename(file.originalname),
                format: format.stored,
                originalFilename: file.originalname,
                storageKey,
                fileSizeBytes: file.size,
            },
            include: EBOOK_INCLUDE,
        });

        return toEbookResponse(created);
    }

    public async findMany(
        userId: string,
        query: EbookListQuery,
    ): Promise<EbookListResponse> {
        const customFields = await this.metadataFields.findCustomFields(userId);
        const where = ebookWhereSql(
            userId,
            query.search,
            query.filters ?? [],
            customFields,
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

    public async update(
        userId: string,
        id: string,
        request: UpdateEbookRequest,
    ): Promise<EbookResponse> {
        await this.findOwned(userId, id);

        const customFields = await this.metadataFields.findCustomFields(userId);
        const customWrites = (request.customFields ?? []).map((change) =>
            resolveCustomFieldChange(change, customFields),
        );

        await this.prisma.$transaction(async (tx) => {
            await tx.ebook.update({
                where: { id },
                // Custom fields live in other rows; the e-book changes anyway.
                data: { ...defaultFieldData(request), updatedAt: new Date() },
            });

            for (const write of customWrites) {
                await writeCustomField(tx, id, write);
            }
        });

        return this.findOne(userId, id);
    }

    public async remove(userId: string, id: string): Promise<void> {
        const ebook = await this.findOwned(userId, id);

        if (ebook.storageKey !== null) {
            await this.files.delete(ebook.storageKey);
        }

        await this.prisma.ebook.delete({ where: { id } });
    }

    /** The raw row plus an open read stream, for streaming a download. */
    public async openFile(
        userId: string,
        id: string,
    ): Promise<{ ebook: Ebook; stream: Readable }> {
        const ebook = await this.findOwned(userId, id);

        if (ebook.storageKey === null) {
            throw new NotFoundException('This e-book has no file attached');
        }

        return { ebook, stream: await this.files.read(ebook.storageKey) };
    }

    /** All rows must belong to the user and exist, or the whole request fails. */
    public async findManyOwned(
        userId: string,
        ids: string[],
    ): Promise<Ebook[]> {
        const ebooks = await this.prisma.ebook.findMany({
            where: { id: { in: ids }, userId },
        });

        if (ebooks.length !== ids.length) {
            throw new NotFoundException('One or more e-books were not found');
        }

        return ebooks;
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

function titleFromFilename(filename: string): string {
    const lastDot = filename.lastIndexOf('.');

    return lastDot <= 0 ? filename : filename.slice(0, lastDot);
}

/** The default fields the request sets; absent ones stay as they are. */
function defaultFieldData(
    request: UpdateEbookRequest,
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
            ? { publisher: request.publisher }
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
