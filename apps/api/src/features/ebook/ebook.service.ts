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
    detectFormat,
    storedFormatForWire,
    toWireFormat,
} from './ebook-format';

@Injectable()
export class EbookService {
    public constructor(
        private readonly prisma: PrismaService,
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
        });

        return toResponse(created);
    }

    public async findMany(
        userId: string,
        query: EbookListQuery,
    ): Promise<EbookListResponse> {
        const where: Prisma.EbookWhereInput = {
            userId,
            ...(query.format !== undefined
                ? { format: storedFormatForWire(query.format) }
                : {}),
            ...(query.search !== undefined && query.search !== ''
                ? {
                      title: {
                          contains: query.search,
                          mode: Prisma.QueryMode.insensitive,
                      },
                  }
                : {}),
        };

        const [items, total] = await Promise.all([
            this.prisma.ebook.findMany({
                where,
                orderBy: { [query.sortBy]: query.sortDir },
                skip: (query.page - 1) * query.pageSize,
                take: query.pageSize,
            }),
            this.prisma.ebook.count({ where }),
        ]);

        return {
            items: items.map(toResponse),
            total,
            page: query.page,
            pageSize: query.pageSize,
        };
    }

    public async findOne(userId: string, id: string): Promise<EbookResponse> {
        return toResponse(await this.findOwned(userId, id));
    }

    public async update(
        userId: string,
        id: string,
        request: UpdateEbookRequest,
    ): Promise<EbookResponse> {
        await this.findOwned(userId, id);

        const updated = await this.prisma.ebook.update({
            where: { id },
            data: { title: request.title },
        });

        return toResponse(updated);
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

    private async findOwned(userId: string, id: string): Promise<Ebook> {
        const ebook = await this.prisma.ebook.findFirst({
            where: { id, userId },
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

function toResponse(ebook: Ebook): EbookResponse {
    return {
        id: ebook.id,
        title: ebook.title,
        format: toWireFormat(ebook.format),
        originalFilename: ebook.originalFilename,
        fileSizeBytes: ebook.fileSizeBytes,
        createdAt: ebook.createdAt.toISOString(),
        updatedAt: ebook.updatedAt.toISOString(),
    };
}
