import { randomUUID } from 'node:crypto';

import type { Category, CategoryListResponse } from '@coorpus/rest-contract';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { createConfirmedUser, type LoggedIn, type Server } from './e2e-helpers';

describe('categories (e2e)', () => {
    const ownerEmail = `category-test-owner-${randomUUID()}@example.com`;
    const otherEmail = `category-test-other-${randomUUID()}@example.com`;

    let app: INestApplication;
    let server: Server;
    let prisma: PrismaService;
    let owner: LoggedIn;
    let other: LoggedIn;

    let science: Category;
    let physics: Category;
    let optics: Category;

    function as(user: LoggedIn, test: request.Test): request.Test {
        return test.set('Authorization', `Bearer ${user.accessToken}`);
    }

    async function create(
        name: string,
        parentId: string | null = null,
    ): Promise<Category> {
        const response = await as(
            owner,
            request(server).post('/categories').send({ name, parentId }),
        ).expect(201);

        return response.body as Category;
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
        await app.close();
    });

    it('builds a tree', async () => {
        science = await create('Science');
        physics = await create('Physics', science.id);
        optics = await create('Optics', physics.id);
        await create('art');

        expect(physics).toMatchObject({
            parentId: science.id,
            name: 'Physics',
            ebookCount: 0,
        });

        const response = await as(
            owner,
            request(server).get('/categories'),
        ).expect(200);

        expect(
            (response.body as CategoryListResponse).items.map(
                (item) => item.name,
            ),
        ).toEqual(['art', 'Optics', 'Physics', 'Science']);
    });

    it('refuses a sibling with the same name in any case', async () => {
        await as(
            owner,
            request(server)
                .post('/categories')
                .send({ name: 'physics', parentId: science.id }),
        ).expect(409);

        // The same name under another parent is fine.
        await create('Physics');
    });

    it('renames and moves a category', async () => {
        const response = await as(
            owner,
            request(server)
                .patch(`/categories/${optics.id}`)
                .send({ name: 'Light', parentId: science.id }),
        ).expect(200);

        expect(response.body).toMatchObject({
            parentId: science.id,
            name: 'Light',
        });

        await as(
            owner,
            request(server)
                .patch(`/categories/${optics.id}`)
                .send({ parentId: physics.id }),
        ).expect(200);
    });

    it('refuses to move a category into its own subtree', async () => {
        await as(
            owner,
            request(server)
                .patch(`/categories/${science.id}`)
                .send({ parentId: optics.id }),
        ).expect(400);

        await as(
            owner,
            request(server)
                .patch(`/categories/${science.id}`)
                .send({ parentId: science.id }),
        ).expect(400);
    });

    it('deletes only an empty category', async () => {
        await as(
            owner,
            request(server).delete(`/categories/${physics.id}`),
        ).expect(409);

        await as(
            owner,
            request(server).delete(`/categories/${optics.id}`),
        ).expect(204);
        await as(
            owner,
            request(server).delete(`/categories/${physics.id}`),
        ).expect(204);
    });

    it("keeps one user's categories from another", async () => {
        const response = await as(
            other,
            request(server).get('/categories'),
        ).expect(200);

        expect((response.body as CategoryListResponse).items).toEqual([]);

        await as(
            other,
            request(server)
                .post('/categories')
                .send({ name: 'Mine', parentId: science.id }),
        ).expect(404);
        await as(
            other,
            request(server).delete(`/categories/${science.id}`),
        ).expect(404);
    });
});
