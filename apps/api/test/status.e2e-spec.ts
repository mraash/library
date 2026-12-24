import { randomUUID } from 'node:crypto';
import { rm } from 'node:fs/promises';
import { join } from 'node:path';

import type { Status, StatusListResponse } from '@coorpus/rest-contract';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { createConfirmedUser, type LoggedIn, type Server } from './e2e-helpers';

describe('statuses (e2e)', () => {
    const ownerEmail = `status-test-owner-${randomUUID()}@example.com`;
    const otherEmail = `status-test-other-${randomUUID()}@example.com`;

    let app: INestApplication;
    let server: Server;
    let prisma: PrismaService;
    let owner: LoggedIn;
    let other: LoggedIn;

    function as(user: LoggedIn, test: request.Test): request.Test {
        return test.set('Authorization', `Bearer ${user.accessToken}`);
    }

    async function list(user: LoggedIn): Promise<StatusListResponse> {
        const response = await as(
            user,
            request(server).get('/statuses'),
        ).expect(200);

        return response.body as StatusListResponse;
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
        await rm(join(process.cwd(), 'storage', owner.userId), {
            recursive: true,
            force: true,
        });
        await app.close();
    });

    it('starts every account with the default statuses and no default', async () => {
        const statuses = await list(owner);

        expect(statuses.items.map((item) => item.name)).toEqual([
            'Planned',
            'Reading',
            'Abandoned',
            'Finished',
        ]);
        expect(statuses.defaultStatusId).toBeNull();
    });

    it('adds a status at the end and refuses a duplicate name', async () => {
        const response = await as(
            owner,
            request(server).post('/statuses').send({ name: 'On hold' }),
        ).expect(201);

        expect(response.body).toMatchObject({ name: 'On hold', ebookCount: 0 });
        expect((await list(owner)).items.at(-1)?.name).toBe('On hold');

        await as(
            owner,
            request(server).post('/statuses').send({ name: 'reading' }),
        ).expect(409);
        await as(
            owner,
            request(server).post('/statuses').send({ name: '-' }),
        ).expect(400);
    });

    it('renames a status', async () => {
        const planned = (await list(owner)).items[0] as Status;

        const response = await as(
            owner,
            request(server)
                .patch(`/statuses/${planned.id}`)
                .send({ name: 'To read' }),
        ).expect(200);

        expect(response.body).toMatchObject({ name: 'To read' });
    });

    it('sets and clears the default status', async () => {
        const reading = (await list(owner)).items[1] as Status;

        const set = await as(
            owner,
            request(server)
                .put('/statuses/default')
                .send({ statusId: reading.id }),
        ).expect(200);

        expect((set.body as StatusListResponse).defaultStatusId).toBe(
            reading.id,
        );

        await as(
            other,
            request(server)
                .put('/statuses/default')
                .send({ statusId: reading.id }),
        ).expect(404);

        // Deleting the default status leaves new e-books with none.
        await as(
            owner,
            request(server).delete(`/statuses/${reading.id}`),
        ).expect(204);
        expect((await list(owner)).defaultStatusId).toBeNull();
    });

    it('refuses to delete a status in use', async () => {
        const finished = (await list(owner)).items.find(
            (item) => item.name === 'Finished',
        ) as Status;

        await prisma.ebook.create({
            data: {
                userId: owner.userId,
                title: 'Read already',
                slug: 'read-already',
                statusId: finished.id,
            },
        });

        await as(
            owner,
            request(server).delete(`/statuses/${finished.id}`),
        ).expect(409);
    });

    it('counts the e-books without a status', async () => {
        const before = (await list(owner)).noStatusEbookCount;

        await prisma.ebook.create({
            data: {
                userId: owner.userId,
                title: 'No status yet',
                slug: 'no-status-yet',
            },
        });

        expect((await list(owner)).noStatusEbookCount).toBe(before + 1);
        expect((await list(other)).noStatusEbookCount).toBe(0);
    });

    it("keeps one user's statuses from another", async () => {
        const finished = (await list(owner)).items.find(
            (item) => item.name === 'Finished',
        ) as Status;

        await as(
            other,
            request(server)
                .patch(`/statuses/${finished.id}`)
                .send({ name: 'Mine' }),
        ).expect(404);
        expect((await list(other)).items).toHaveLength(4);
    });
});
