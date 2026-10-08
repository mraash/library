import { randomUUID } from 'node:crypto';
import { rm } from 'node:fs/promises';
import { join } from 'node:path';

import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

const FIXTURE_PATH = join(__dirname, 'fixtures', 'sample.epub');
const PASSWORD = 'correct horse battery staple';

type Server = Parameters<typeof request>[0];

interface LoggedIn {
    readonly accessToken: string;
    readonly userId: string;
}

async function createConfirmedUser(
    server: Server,
    prisma: PrismaService,
    email: string,
): Promise<LoggedIn> {
    await request(server)
        .post('/auth/sign-up')
        .send({ email, password: PASSWORD })
        .expect(201);

    await prisma.user.update({
        where: { email },
        data: { emailConfirmedAt: new Date() },
    });

    const response = await request(server)
        .post('/auth/log-in')
        .send({ email, password: PASSWORD })
        .expect(200);

    const body = response.body as {
        user: { id: string };
        accessToken: string;
    };

    return { accessToken: body.accessToken, userId: body.user.id };
}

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

    it('keeps a non-Latin file name intact through upload and download', async () => {
        const filename = 'Боэций - Утешение философией.epub';

        const created = await request(server)
            .post('/ebooks')
            .set('Authorization', `Bearer ${owner.accessToken}`)
            .attach('file', FIXTURE_PATH, { filename })
            .expect(201);

        expect(created.body).toMatchObject({
            title: 'Боэций - Утешение философией',
            originalFilename: filename,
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
