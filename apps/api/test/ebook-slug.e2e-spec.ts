import { randomUUID } from 'node:crypto';
import { rm } from 'node:fs/promises';
import { join } from 'node:path';

import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { AppModule } from '../src/app.module';
import { EbookService } from '../src/features/ebook/ebook.service';
import { PrismaService } from '../src/prisma/prisma.service';
import { createConfirmedUser, type LoggedIn, type Server } from './e2e-helpers';

const FIXTURE_PATH = join(__dirname, 'fixtures', 'sample.epub');

interface SluggedEbook {
    readonly id: string;
    readonly slug: string;
    readonly title: string;
}

describe('e-book slugs (e2e)', () => {
    const ownerEmail = `slug-test-owner-${randomUUID()}@example.com`;
    const otherEmail = `slug-test-other-${randomUUID()}@example.com`;

    let app: INestApplication;
    let server: Server;
    let prisma: PrismaService;
    let owner: LoggedIn;
    let other: LoggedIn;

    async function upload(
        user: LoggedIn,
        title: string,
    ): Promise<SluggedEbook> {
        const response = await request(server)
            .post('/ebooks')
            .set('Authorization', `Bearer ${user.accessToken}`)
            .field('title', title)
            .attach('file', FIXTURE_PATH)
            .expect(201);

        return response.body as SluggedEbook;
    }

    async function rename(id: string, title: string): Promise<SluggedEbook> {
        const response = await request(server)
            .patch(`/ebooks/${id}`)
            .set('Authorization', `Bearer ${owner.accessToken}`)
            .send({ title })
            .expect(200);

        return response.body as SluggedEbook;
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
    });

    afterAll(async () => {
        await prisma.user.deleteMany({
            where: { email: { in: [ownerEmail, otherEmail] } },
        });

        for (const user of [owner, other]) {
            await rm(join(process.cwd(), 'storage', user.userId), {
                recursive: true,
                force: true,
            });
        }

        await app.close();
    });

    it('numbers the slugs of e-books with the same title', async () => {
        const first = await upload(owner, 'Война и мир');
        const second = await upload(owner, 'Война и мир');
        const third = await upload(owner, 'Voyna i mir');

        expect([first.slug, second.slug, third.slug]).toEqual([
            'voyna-i-mir',
            'voyna-i-mir-2',
            'voyna-i-mir-3',
        ]);
    });

    it('gives another user the same slug without a number', async () => {
        const ebook = await upload(other, 'Война и мир');

        expect(ebook.slug).toBe('voyna-i-mir');
    });

    it('finds the e-book by its slug, for its owner only', async () => {
        const ebook = await upload(owner, 'Lookup by slug');

        const response = await request(server)
            .get(`/ebooks/by-slug/${ebook.slug}`)
            .set('Authorization', `Bearer ${owner.accessToken}`)
            .expect(200);

        expect((response.body as SluggedEbook).id).toBe(ebook.id);

        await request(server)
            .get(`/ebooks/by-slug/${ebook.slug}`)
            .set('Authorization', `Bearer ${other.accessToken}`)
            .expect(404);
    });

    it('finds an e-book whose slug is also a route under an id', async () => {
        const ebook = await upload(owner, 'Cover');

        const response = await request(server)
            .get('/ebooks/by-slug/cover')
            .set('Authorization', `Bearer ${owner.accessToken}`)
            .expect(200);

        expect((response.body as SluggedEbook).id).toBe(ebook.id);
    });

    it('makes a new slug when the title changes', async () => {
        const ebook = await upload(owner, 'Before the rename');
        const renamed = await rename(ebook.id, 'After the rename');

        expect(renamed.slug).toBe('after-the-rename');

        await request(server)
            .get('/ebooks/by-slug/before-the-rename')
            .set('Authorization', `Bearer ${owner.accessToken}`)
            .expect(404);
    });

    it('keeps a numbered slug while it still suits the title', async () => {
        const ebook = await upload(owner, 'Kept slug');
        const duplicate = await upload(owner, 'Kept slug');

        await rename(ebook.id, 'Something else');

        const renamed = await rename(duplicate.id, 'Kept slug!');

        expect(renamed.slug).toBe('kept-slug-2');
    });

    it('numbers the slugs of e-books given one title in a bulk edit', async () => {
        const ebooks = [
            await upload(owner, 'Bulk one'),
            await upload(owner, 'Bulk two'),
        ];

        await request(server)
            .patch('/ebooks')
            .set('Authorization', `Bearer ${owner.accessToken}`)
            .send({
                ids: ebooks.map((ebook) => ebook.id),
                changes: [
                    { field: 'title', operation: 'set', value: 'Bulk title' },
                ],
            })
            .expect(200);

        const slugs = await prisma.ebook.findMany({
            where: { id: { in: ebooks.map((ebook) => ebook.id) } },
            select: { slug: true },
            orderBy: { slug: 'asc' },
        });

        expect(slugs.map((row) => row.slug)).toEqual([
            'bulk-title',
            'bulk-title-2',
        ]);
    });

    it('makes slugs for e-books that have their id as the slug', async () => {
        const ebook = await upload(owner, 'Made before slugs');
        const { updatedAt } = await prisma.ebook.update({
            where: { id: ebook.id },
            data: { slug: ebook.id },
            select: { updatedAt: true },
        });

        await app.get(EbookService).generateMissingSlugs();

        const stored = await prisma.ebook.findUniqueOrThrow({
            where: { id: ebook.id },
            select: { slug: true, updatedAt: true },
        });

        expect(stored).toEqual({ slug: 'made-before-slugs', updatedAt });
    });
});
