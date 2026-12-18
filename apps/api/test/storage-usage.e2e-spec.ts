import { randomUUID } from 'node:crypto';
import { rm } from 'node:fs/promises';
import { join } from 'node:path';

import {
    type AttachFileChoices,
    type Ebook,
    STORAGE_FULL_MESSAGE,
    type StorageUsageResponse,
} from '@coorpus/rest-contract';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PDFDocument } from 'pdf-lib';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { AppModule } from '../src/app.module';
import { STORAGE_LIMIT_BYTES } from '../src/features/storage-usage/storage-usage.service';
import { PrismaService } from '../src/prisma/prisma.service';
import { createConfirmedUser, type LoggedIn, type Server } from './e2e-helpers';

/** Far under what the size column holds, yet a few of them fill the storage. */
const LARGE_FILE_BYTES = 1024 ** 3;

const CHOICES: AttachFileChoices = {
    defaultFields: [],
    customFields: [],
    cover: 'saved',
    coverPlacement: 'add',
};

describe('storage usage (e2e)', () => {
    const ownerEmail = `storage-usage-test-owner-${randomUUID()}@example.com`;
    const otherEmail = `storage-usage-test-other-${randomUUID()}@example.com`;

    let app: INestApplication;
    let server: Server;
    let prisma: PrismaService;
    let owner: LoggedIn;
    let other: LoggedIn;
    let file: Buffer;

    async function usageOf(user: LoggedIn): Promise<StorageUsageResponse> {
        const response = await request(server)
            .get('/storage-usage')
            .set('Authorization', `Bearer ${user.accessToken}`)
            .expect(200);

        return response.body as StorageUsageResponse;
    }

    function upload(): request.Test {
        return request(server)
            .post('/ebooks')
            .set('Authorization', `Bearer ${owner.accessToken}`)
            .attach('file', file, 'book.pdf');
    }

    /** Records files of the given total size, without storing any. */
    async function fillStorage(bytes: number): Promise<void> {
        const sizes: number[] = [];

        for (let left = bytes; left > 0; left -= LARGE_FILE_BYTES) {
            sizes.push(Math.min(left, LARGE_FILE_BYTES));
        }

        await prisma.ebook.createMany({
            data: sizes.map((fileSizeBytes, index) => ({
                userId: owner.userId,
                title: `Large ${String(index)}`,
                slug: `large-${String(index)}`,
                fileSizeBytes,
            })),
        });
    }

    beforeAll(async () => {
        const moduleRef = await Test.createTestingModule({
            imports: [AppModule],
        }).compile();

        app = moduleRef.createNestApplication();
        await app.init();
        server = app.getHttpServer() as Server;

        prisma = app.get(PrismaService);
        owner = await createConfirmedUser(server, prisma, ownerEmail);
        other = await createConfirmedUser(server, prisma, otherEmail);

        const document = await PDFDocument.create();

        document.addPage([595, 842]);
        file = Buffer.from(await document.save());
    });

    beforeEach(async () => {
        await prisma.ebook.deleteMany({ where: { userId: owner.userId } });
    });

    afterAll(async () => {
        await prisma.user.deleteMany({
            where: { email: { in: [ownerEmail, otherEmail] } },
        });
        await rm(join(process.cwd(), 'storage', owner.userId), {
            recursive: true,
            force: true,
        });
        await app.close();
    });

    it('requires a logged-in user', async () => {
        await request(server).get('/storage-usage').expect(401);
    });

    it('is zero without files, and the limit is 15 GB', async () => {
        expect(await usageOf(owner)).toEqual({
            usedBytes: 0,
            limitBytes: 16_106_127_360,
        });
    });

    it("counts the user's own files only", async () => {
        await upload().expect(201);
        await upload().expect(201);

        expect((await usageOf(owner)).usedBytes).toBe(2 * file.length);
        expect((await usageOf(other)).usedBytes).toBe(0);
    });

    it('gives the space back when an e-book is deleted', async () => {
        const ebook = (await upload().expect(201)).body as Ebook;

        await request(server)
            .delete(`/ebooks/${ebook.id}`)
            .set('Authorization', `Bearer ${owner.accessToken}`)
            .expect(204);

        expect((await usageOf(owner)).usedBytes).toBe(0);
    });

    it('takes a file that fills the storage to the last byte', async () => {
        await fillStorage(STORAGE_LIMIT_BYTES - file.length);
        await upload().expect(201);

        expect((await usageOf(owner)).usedBytes).toBe(STORAGE_LIMIT_BYTES);
    });

    it('refuses a new e-book whose file does not fit', async () => {
        await fillStorage(STORAGE_LIMIT_BYTES - file.length + 1);

        const before = await prisma.ebook.count({
            where: { userId: owner.userId },
        });
        const response = await upload().expect(413);

        expect((response.body as { message: string }).message).toBe(
            STORAGE_FULL_MESSAGE,
        );
        expect(
            await prisma.ebook.count({ where: { userId: owner.userId } }),
        ).toBe(before);
    });

    it('refuses to attach a file that does not fit', async () => {
        await fillStorage(STORAGE_LIMIT_BYTES - file.length + 1);

        const empty = (
            await request(server)
                .post('/ebooks/empty')
                .set('Authorization', `Bearer ${owner.accessToken}`)
                .send({ title: 'Empty' })
                .expect(201)
        ).body as Ebook;

        await request(server)
            .put(`/ebooks/${empty.id}/file`)
            .set('Authorization', `Bearer ${owner.accessToken}`)
            .field('choices', JSON.stringify(CHOICES))
            .attach('file', file, 'book.pdf')
            .expect(413);

        const stored = await prisma.ebook.findUniqueOrThrow({
            where: { id: empty.id },
            select: { storageKey: true },
        });

        expect(stored.storageKey).toBeNull();
    });
});
