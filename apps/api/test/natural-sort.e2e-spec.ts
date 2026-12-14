import { randomUUID } from 'node:crypto';
import { rm } from 'node:fs/promises';
import { join } from 'node:path';

import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { createConfirmedUser, type LoggedIn, type Server } from './e2e-helpers';

const FIXTURE_PATH = join(__dirname, 'fixtures', 'sample.epub');

interface Named {
    readonly id: string;
    readonly title: string;
}

/** Numbers within text sort as numbers wherever text is sorted. */
describe('natural sort (e2e)', () => {
    const email = `natural-sort-${randomUUID()}@example.com`;

    let app: INestApplication;
    let server: Server;
    let prisma: PrismaService;
    let owner: LoggedIn;

    function get(path: string): request.Test {
        return request(server)
            .get(path)
            .set('Authorization', `Bearer ${owner.accessToken}`);
    }

    async function upload(title: string): Promise<Named> {
        const response = await request(server)
            .post('/ebooks')
            .set('Authorization', `Bearer ${owner.accessToken}`)
            .field('title', title)
            .attach('file', FIXTURE_PATH)
            .expect(201);

        return response.body as Named;
    }

    async function createCategory(
        name: string,
        parentId: string | null = null,
    ): Promise<string> {
        const response = await request(server)
            .post('/categories')
            .set('Authorization', `Bearer ${owner.accessToken}`)
            .send({ name, parentId })
            .expect(201);

        return (response.body as { id: string }).id;
    }

    async function setCategory(
        ebookId: string,
        categoryId: string,
    ): Promise<void> {
        await request(server)
            .patch(`/ebooks/${ebookId}`)
            .set('Authorization', `Bearer ${owner.accessToken}`)
            .send({ categoryId })
            .expect(200);
    }

    async function titlesSortedBy(sortBy: string): Promise<string[]> {
        const response = await get('/ebooks')
            .query({ sortBy, sortDir: 'asc' })
            .expect(200);

        return (response.body as { items: Named[] }).items.map(
            (item) => item.title,
        );
    }

    beforeAll(async () => {
        const moduleRef = await Test.createTestingModule({
            imports: [AppModule],
        }).compile();

        app = moduleRef.createNestApplication();
        await app.init();
        server = app.getHttpServer() as Server;

        prisma = app.get(PrismaService);
        owner = await createConfirmedUser(server, prisma, email);
    });

    afterAll(async () => {
        await prisma.user.deleteMany({ where: { email } });
        await rm(join(process.cwd(), 'storage', owner.userId), {
            recursive: true,
            force: true,
        });
        await app.close();
    });

    it('sorts titles with numbers in numeric order, ignoring case', async () => {
        await upload('Volume 10');
        await upload('volume 2');
        await upload('Volume 1');

        expect(await titlesSortedBy('title')).toEqual([
            'Volume 1',
            'volume 2',
            'Volume 10',
        ]);
    });

    it('lists the distinct values of a field in numeric order', async () => {
        const response = await get('/metadata-fields/title/values').expect(200);

        expect(
            (response.body as { items: { value: string }[] }).items.map(
                (item) => item.value,
            ),
        ).toEqual(['Volume 1', 'volume 2', 'Volume 10']);
    });

    it('lists sibling categories in numeric order', async () => {
        await createCategory('Part 10');
        await createCategory('Part 2');

        const response = await get('/categories').expect(200);

        expect(
            (response.body as { items: { name: string }[] }).items.map(
                (item) => item.name,
            ),
        ).toEqual(['Part 2', 'Part 10']);
    });

    it('sorts by category path, a parent before its sub-categories', async () => {
        const science = await createCategory('Science');
        const scienceFiction = await createCategory('Science fiction');
        const chapter10 = await createCategory('Chapter 10', science);
        const chapter2 = await createCategory('Chapter 2', science);

        await setCategory((await upload('In science')).id, science);
        await setCategory((await upload('In chapter 10')).id, chapter10);
        await setCategory((await upload('In chapter 2')).id, chapter2);
        await setCategory((await upload('In fiction')).id, scienceFiction);

        // E-books in no category go last.
        expect((await titlesSortedBy('category')).slice(0, 4)).toEqual([
            'In science',
            'In chapter 2',
            'In chapter 10',
            'In fiction',
        ]);
    });
});
