import { randomUUID } from 'node:crypto';
import { rm } from 'node:fs/promises';
import { join } from 'node:path';

import {
    ENCRYPTED_PDF_MESSAGE,
    SIGNED_PDF_MESSAGE,
} from '@coorpus/rest-contract';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { createConfirmedUser, type LoggedIn, type Server } from './e2e-helpers';
import { encryptedPdf, pdfWithSignatureField } from './pdf-samples';

const FIXTURE_PATH = join(__dirname, 'fixtures', 'sample.epub');

describe('e-book CRUD (e2e)', () => {
    const ownerEmail = `ebook-test-owner-${randomUUID()}@example.com`;
    const otherEmail = `ebook-test-other-${randomUUID()}@example.com`;

    let app: INestApplication;
    let server: Server;
    let prisma: PrismaService;
    let owner: LoggedIn;
    let other: LoggedIn;
    let ebookId: string;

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
    });

    afterAll(async () => {
        await prisma.user.deleteMany({
            where: { email: { in: [ownerEmail, otherEmail] } },
        });
        await rm(join(process.cwd(), 'storage', owner.userId), {
            recursive: true,
            force: true,
        });
        await rm(join(process.cwd(), 'storage', other.userId), {
            recursive: true,
            force: true,
        });
        await app.close();
    });

    it('creates an e-book from an uploaded file, deriving the title', async () => {
        const response = await request(server)
            .post('/ebooks')
            .set('Authorization', `Bearer ${owner.accessToken}`)
            .attach('file', FIXTURE_PATH)
            .expect(201);

        expect(response.body).toMatchObject({
            title: 'sample',
            format: 'epub',
        });

        ebookId = (response.body as { id: string }).id;
    });

    it('refuses an encrypted or signed PDF and stores nothing', async () => {
        const before = await prisma.ebook.count({
            where: { userId: owner.userId },
        });

        for (const [file, message] of [
            [await encryptedPdf(), ENCRYPTED_PDF_MESSAGE],
            [await pdfWithSignatureField(true), SIGNED_PDF_MESSAGE],
        ] as const) {
            const response = await request(server)
                .post('/ebooks')
                .set('Authorization', `Bearer ${owner.accessToken}`)
                .attach('file', file, 'protected.pdf')
                .expect(422);

            expect((response.body as { message: string }).message).toBe(
                message,
            );
        }

        expect(
            await prisma.ebook.count({ where: { userId: owner.userId } }),
        ).toBe(before);
    });

    it('finds the e-book by title search', async () => {
        const response = await request(server)
            .get('/ebooks')
            .query({ search: 'sample' })
            .set('Authorization', `Bearer ${owner.accessToken}`)
            .expect(200);

        const body = response.body as { items: { id: string }[] };

        expect(body.items.map((item) => item.id)).toContain(ebookId);
    });

    it('returns the e-book to its owner', async () => {
        await request(server)
            .get(`/ebooks/${ebookId}`)
            .set('Authorization', `Bearer ${owner.accessToken}`)
            .expect(200);
    });

    it('hides the e-book from another user', async () => {
        await request(server)
            .get(`/ebooks/${ebookId}`)
            .set('Authorization', `Bearer ${other.accessToken}`)
            .expect(404);
    });

    it('updates the title', async () => {
        const response = await request(server)
            .patch(`/ebooks/${ebookId}`)
            .set('Authorization', `Bearer ${owner.accessToken}`)
            .send({ title: 'Renamed sample' })
            .expect(200);

        expect((response.body as { title: string }).title).toBe(
            'Renamed sample',
        );
    });

    it('streams the file back with its content type', async () => {
        const response = await request(server)
            .get(`/ebooks/${ebookId}/download`)
            .set('Authorization', `Bearer ${owner.accessToken}`)
            .expect(200);

        expect(response.headers['content-type']).toBe('application/epub+zip');
    });

    it('renames the file, which then downloads under the new name', async () => {
        const filename = 'Consolatio philosophiae.epub';

        const renamed = await request(server)
            .patch(`/ebooks/${ebookId}`)
            .set('Authorization', `Bearer ${owner.accessToken}`)
            .send({ filename })
            .expect(200);

        expect((renamed.body as { filename: string }).filename).toBe(filename);

        const downloaded = await request(server)
            .get(`/ebooks/${ebookId}/download`)
            .set('Authorization', `Bearer ${owner.accessToken}`)
            .expect(200);

        expect(downloaded.headers['content-disposition']).toContain(
            `filename="${filename}"`,
        );
    });

    it.each([
        ['an extension of another format', 'Consolatio.pdf'],
        ['no name before the extension', '.epub'],
        ['a slash', 'Boethius/Consolatio.epub'],
        ['a control character', 'Consolatio\u0007.epub'],
        ['nothing but spaces', '   '],
    ])('refuses a file name with %s', async (_case, filename) => {
        await request(server)
            .patch(`/ebooks/${ebookId}`)
            .set('Authorization', `Bearer ${owner.accessToken}`)
            .send({ filename })
            .expect(400);
    });

    it('keeps a non-Latin file name intact through upload and download', async () => {
        const filename = 'Боэций - Утешение философией.epub';

        const created = await request(server)
            .post('/ebooks')
            .set('Authorization', `Bearer ${owner.accessToken}`)
            .attach('file', FIXTURE_PATH, { filename })
            .expect(201);

        expect(created.body).toMatchObject({
            title: 'Боэций - Утешение философией',
            filename,
        });

        const downloaded = await request(server)
            .get(`/ebooks/${(created.body as { id: string }).id}/download`)
            .set('Authorization', `Bearer ${owner.accessToken}`)
            .expect(200);

        expect(downloaded.headers['content-disposition']).toContain(
            `filename*=UTF-8''${encodeURIComponent(filename)}`,
        );
    });

    it('deletes the e-book', async () => {
        await request(server)
            .delete(`/ebooks/${ebookId}`)
            .set('Authorization', `Bearer ${owner.accessToken}`)
            .expect(204);

        await request(server)
            .get(`/ebooks/${ebookId}`)
            .set('Authorization', `Bearer ${owner.accessToken}`)
            .expect(404);
    });
});
