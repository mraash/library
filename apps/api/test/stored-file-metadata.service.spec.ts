import { Readable } from 'node:stream';

import { EbookFormat } from '@coorpus/prisma-client';
import { beforeEach, describe, expect, it } from 'vitest';

import { EbookFileLock } from '../src/features/metadata/file-metadata/ebook-file-lock';
import { FileMetadataService } from '../src/features/metadata/file-metadata/file-metadata.service';
import { StoredFileMetadataService } from '../src/features/metadata/file-metadata/stored-file-metadata.service';
import type { PrismaService } from '../src/prisma/prisma.service';
import type { FileStorage } from '../src/storage/file-storage';

const UPDATED_AT = new Date('2026-01-01T00:00:00Z');
const FB2 =
    '<?xml version="1.0" encoding="UTF-8"?><FictionBook><description>' +
    '<title-info><author><nickname>Old</nickname></author>' +
    '<book-title>Old title</book-title><lang>en</lang></title-info>' +
    '<custom-info info-type="Shelf">A1</custom-info>' +
    '</description><body><p>Text</p></body></FictionBook>';

class MemoryStorage implements FileStorage {
    public readonly files = new Map<string, Buffer>();

    public save(key: string, data: Buffer): Promise<void> {
        this.files.set(key, data);

        return Promise.resolve();
    }

    public read(key: string): Promise<Readable> {
        const data = this.files.get(key);

        return data === undefined
            ? Promise.reject(new Error(`No file ${key}`))
            : Promise.resolve(Readable.from([data]));
    }

    public delete(key: string): Promise<void> {
        this.files.delete(key);

        return Promise.resolve();
    }
}

function ebookRow(id: string, storageKey: string | null): object {
    return {
        id,
        userId: 'u',
        title: 'New title',
        authors: ['Jane Doe'],
        language: 'lv',
        publisher: null,
        year: null,
        isbn: null,
        series: null,
        seriesNumber: null,
        description: null,
        tags: [],
        format: storageKey === null ? null : EbookFormat.FB2,
        storageKey,
        fieldValues: [],
        updatedAt: UPDATED_AT,
    };
}

describe('StoredFileMetadataService', () => {
    const fileMetadata = new FileMetadataService();
    let storage: MemoryStorage;
    let updates: unknown[];
    let service: StoredFileMetadataService;

    beforeEach(() => {
        const rows = new Map([
            ['a', ebookRow('a', 'u/a')],
            ['missing', ebookRow('missing', 'u/missing')],
            ['empty', ebookRow('empty', null)],
        ]);
        const prisma = {
            ebook: {
                findUnique: ({ where }: { where: { id: string } }) =>
                    Promise.resolve(rows.get(where.id) ?? null),
                updateMany: (query: unknown) => {
                    updates.push(query);

                    return Promise.resolve({ count: 1 });
                },
            },
            metadataField: { findMany: () => Promise.resolve([]) },
        };

        updates = [];
        storage = new MemoryStorage();
        storage.files.set('u/a', Buffer.from(FB2));
        service = new StoredFileMetadataService(
            prisma as unknown as PrismaService,
            fileMetadata,
            new EbookFileLock(),
            storage,
        );
    });

    async function storedMetadata(): ReturnType<FileMetadataService['read']> {
        return fileMetadata.read(
            EbookFormat.FB2,
            storage.files.get('u/a') ?? Buffer.alloc(0),
        );
    }

    it('writes the metadata into the stored file and records its size', async () => {
        await service.write(['a']);

        expect(await storedMetadata()).toMatchObject({
            title: 'New title',
            authors: ['Jane Doe'],
            language: 'lv',
            custom: [{ name: 'Shelf', value: 'A1' }],
        });
        expect(updates).toEqual([
            {
                where: { id: 'a' },
                data: {
                    fileSizeBytes: storage.files.get('u/a')?.length,
                    updatedAt: UPDATED_AT,
                },
            },
        ]);
    });

    it('takes a removed custom field out of the file', async () => {
        await service.write(['a'], ['Shelf']);

        expect((await storedMetadata()).custom).toEqual([]);
    });

    it('goes on past e-books with no file or an unreadable one', async () => {
        await service.write(['deleted', 'empty', 'missing', 'a']);

        expect((await storedMetadata()).title).toBe('New title');
        expect(updates).toHaveLength(1);
    });
});
