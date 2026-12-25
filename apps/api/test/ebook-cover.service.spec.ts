import { Readable } from 'node:stream';

import { EbookFormat } from '@coorpus/prisma-client';
import { describe, expect, it } from 'vitest';

import { EbookCoverService } from '../src/features/ebook/ebook-cover.service';
import type { CoverReading } from '../src/features/metadata/file-metadata/cover-image';
import { EbookFileLock } from '../src/features/metadata/file-metadata/ebook-file-lock';
import type { FileMetadataService } from '../src/features/metadata/file-metadata/file-metadata.service';
import type { PrismaService } from '../src/prisma/prisma.service';
import type { FileStorage } from '../src/storage/file-storage';

const UPDATED_AT = new Date('2026-01-01T00:00:00Z');
const PNG_TYPE = { mediaType: 'image/png', extension: '.png' };

/** What each stored file's content makes the fake reader find. */
const READINGS: ReadonlyMap<string, CoverReading> = new Map<
    string,
    CoverReading
>([
    [
        'with cover',
        {
            kind: 'found',
            cover: { data: Buffer.from('image'), type: PNG_TYPE },
        },
    ],
    ['without cover', { kind: 'none' }],
    ['garbage', { kind: 'unparsable' }],
]);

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

interface StoredEbook {
    readonly id: string;
    readonly content: string | null;
}

/**
 * A service over stored e-books, each file holding the given content, or
 * missing from storage when it is null. The e-books in `deleted` are gone
 * by the time a cover is recorded for them.
 */
function serviceFor(
    ebooks: readonly StoredEbook[],
    deleted: readonly string[] = [],
): { service: EbookCoverService; storage: MemoryStorage } {
    const storage = new MemoryStorage();

    for (const ebook of ebooks) {
        if (ebook.content !== null) {
            storage.files.set(`u/${ebook.id}`, Buffer.from(ebook.content));
        }
    }

    const prisma = {
        ebook: {
            findMany: () =>
                Promise.resolve(
                    ebooks.map((ebook) => ({
                        id: ebook.id,
                        userId: 'u',
                        storageKey: `u/${ebook.id}`,
                        format: EbookFormat.EPUB,
                        updatedAt: UPDATED_AT,
                    })),
                ),
            updateMany: ({ where }: { where: { id: string } }) =>
                Promise.resolve({
                    count: deleted.includes(where.id) ? 0 : 1,
                }),
        },
    };
    const fileMetadata = {
        readCover: (_format: EbookFormat, data: Buffer) =>
            Promise.resolve(READINGS.get(data.toString()) ?? { kind: 'none' }),
    };

    return {
        service: new EbookCoverService(
            prisma as unknown as PrismaService,
            fileMetadata as unknown as FileMetadataService,
            new EbookFileLock(),
            storage,
        ),
        storage,
    };
}

describe('EbookCoverService.extractMissing', () => {
    it('counts every way a file can turn out', async () => {
        const { service, storage } = serviceFor([
            { id: 'a', content: 'with cover' },
            { id: 'b', content: 'without cover' },
            { id: 'c', content: 'garbage' },
            { id: 'd', content: null },
        ]);

        expect(await service.extractMissing()).toEqual({
            checked: 4,
            stored: 1,
            withoutCover: 1,
            unparsable: 1,
            unreadable: 1,
        });
        expect(storage.files.has('u/a-cover.png')).toBe(true);
    });

    it('deletes a cover stored for an e-book deleted meanwhile', async () => {
        const { service, storage } = serviceFor(
            [{ id: 'a', content: 'with cover' }],
            ['a'],
        );

        expect(await service.extractMissing()).toMatchObject({
            checked: 1,
            stored: 0,
        });
        expect(storage.files.has('u/a-cover.png')).toBe(false);
    });
});
