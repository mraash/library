import { randomUUID } from 'node:crypto';
import { rm } from 'node:fs/promises';
import { join } from 'node:path';

import type {
    Category,
    Ebook,
    EbookListResponse,
    FilterCondition,
    StatusListResponse,
} from '@coorpus/rest-contract';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { createConfirmedUser, type LoggedIn, type Server } from './e2e-helpers';

const FIXTURE_PATH = join(__dirname, 'fixtures', 'sample.epub');

describe('e-book organization (e2e)', () => {
    const ownerEmail = `organization-test-owner-${randomUUID()}@example.com`;
    const otherEmail = `organization-test-other-${randomUUID()}@example.com`;

    let app: INestApplication;
    let server: Server;
    let prisma: PrismaService;
    let owner: LoggedIn;
    let other: LoggedIn;

    /** Algebra, Biology, Chemistry: created in this order. */
    const ids: string[] = [];
    let statuses: StatusListResponse;
    let science: Category;
    let biology: Category;
    let math: Category;

    function as(user: LoggedIn, test: request.Test): request.Test {
        return test.set('Authorization', `Bearer ${user.accessToken}`);
    }

    function statusId(name: string): string {
        const status = statuses.items.find((item) => item.name === name);

        if (status === undefined) {
            throw new Error(`No status named ${name}`);
        }

        return status.id;
    }

    async function createCategory(
        name: string,
        parentId: string | null = null,
    ): Promise<Category> {
        const response = await as(
            owner,
            request(server).post('/categories').send({ name, parentId }),
        ).expect(201);

        return response.body as Category;
    }

    async function list(
        filters: readonly FilterCondition[],
        sortBy = 'title',
    ): Promise<string[]> {
        const response = await as(
            owner,
            request(server)
                .get('/ebooks')
                .query({
                    filters: JSON.stringify(filters),
                    sortBy,
                    sortDir: 'asc',
                }),
        ).expect(200);

        return (response.body as EbookListResponse).items.map(
            (item) => item.title,
        );
    }

    async function upload(title: string): Promise<Ebook> {
        const response = await as(
            owner,
            request(server)
                .post('/ebooks')
                .field('title', title)
                .attach('file', FIXTURE_PATH),
        ).expect(201);

        return response.body as Ebook;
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

        statuses = (
            await as(owner, request(server).get('/statuses')).expect(200)
        ).body as StatusListResponse;

        science = await createCategory('Science');
        biology = await createCategory('Biology', science.id);
        math = await createCategory('Math');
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

    it('gives a new e-book the default status', async () => {
        const algebra = await upload('Algebra');

        expect(algebra).toMatchObject({ categoryId: null, statusId: null });

        await as(
            owner,
            request(server)
                .put('/statuses/default')
                .send({ statusId: statusId('Planned') }),
        ).expect(200);

        const biologyBook = await upload('Biology');
        const chemistry = await upload('Chemistry');

        expect(biologyBook.statusId).toBe(statusId('Planned'));
        ids.push(algebra.id, biologyBook.id, chemistry.id);
    });

    it('sets and clears the category and status of an e-book', async () => {
        const set = await as(
            owner,
            request(server)
                .patch(`/ebooks/${ids[0] ?? ''}`)
                .send({ categoryId: math.id, statusId: statusId('Finished') }),
        ).expect(200);

        expect(set.body).toMatchObject({
            categoryId: math.id,
            statusId: statusId('Finished'),
        });

        await as(
            owner,
            request(server)
                .patch(`/ebooks/${ids[1] ?? ''}`)
                .send({ categoryId: biology.id, statusId: null }),
        ).expect(200);

        const cleared = await as(
            owner,
            request(server)
                .patch(`/ebooks/${ids[0] ?? ''}`)
                .send({ statusId: null }),
        ).expect(200);

        expect(cleared.body).toMatchObject({
            categoryId: math.id,
            statusId: null,
        });
    });

    it("refuses another user's category or status", async () => {
        const foreign = await as(
            other,
            request(server).post('/categories').send({ name: 'Foreign' }),
        ).expect(201);

        await as(
            owner,
            request(server)
                .patch(`/ebooks/${ids[0] ?? ''}`)
                .send({ categoryId: (foreign.body as Category).id }),
        ).expect(404);
    });

    it('filters a category with its sub-categories', async () => {
        expect(
            await list([
                { field: 'category', operator: 'is', value: science.id },
            ]),
        ).toEqual(['Biology']);
        expect(
            await list([
                { field: 'category', operator: 'isNot', value: science.id },
            ]),
        ).toEqual(['Algebra', 'Chemistry']);
        expect(
            await list([{ field: 'category', operator: 'isEmpty' }]),
        ).toEqual(['Chemistry']);

        await as(
            owner,
            request(server)
                .get('/ebooks')
                .query({
                    filters: JSON.stringify([
                        { field: 'category', operator: 'is', value: 'Math' },
                    ]),
                }),
        ).expect(400);
    });

    it('filters by status', async () => {
        expect(
            await list([
                {
                    field: 'status',
                    operator: 'is',
                    value: statusId('Planned'),
                },
            ]),
        ).toEqual(['Chemistry']);
        expect(await list([{ field: 'status', operator: 'isEmpty' }])).toEqual([
            'Algebra',
            'Biology',
        ]);
    });

    it('sorts by category path and by status position', async () => {
        // Math, Science/Biology, then none.
        expect(await list([], 'category')).toEqual([
            'Algebra',
            'Biology',
            'Chemistry',
        ]);

        await as(
            owner,
            request(server)
                .patch(`/ebooks/${ids[0] ?? ''}`)
                .send({ statusId: statusId('Finished') }),
        ).expect(200);

        // Planned before Finished, then none.
        expect(await list([], 'status')).toEqual([
            'Chemistry',
            'Algebra',
            'Biology',
        ]);
    });

    it('sets and clears organization fields in bulk', async () => {
        await as(
            owner,
            request(server)
                .patch('/ebooks')
                .send({
                    ids,
                    changes: [
                        {
                            field: 'status',
                            operation: 'set',
                            value: statusId('Reading'),
                        },
                        { field: 'category', operation: 'clear' },
                    ],
                }),
        ).expect(200);

        expect(
            await list([
                {
                    field: 'status',
                    operator: 'is',
                    value: statusId('Reading'),
                },
                { field: 'category', operator: 'isEmpty' },
            ]),
        ).toEqual(['Algebra', 'Biology', 'Chemistry']);

        await as(
            owner,
            request(server)
                .patch('/ebooks')
                .send({
                    ids,
                    changes: [
                        { field: 'category', operation: 'add', value: [] },
                    ],
                }),
        ).expect(400);
    });

    it('refuses to delete a category or status in use', async () => {
        await as(
            owner,
            request(server)
                .patch(`/ebooks/${ids[0] ?? ''}`)
                .send({ categoryId: math.id }),
        ).expect(200);

        await as(
            owner,
            request(server).delete(`/categories/${math.id}`),
        ).expect(409);
        await as(
            owner,
            request(server).delete(`/statuses/${statusId('Reading')}`),
        ).expect(409);
    });
});
