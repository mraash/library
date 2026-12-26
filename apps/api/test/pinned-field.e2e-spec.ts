import { randomUUID } from 'node:crypto';

import {
    customFieldKey,
    type MetadataField,
    type MetadataFieldType,
    type PinnedFieldKey,
    type PinnedFields,
} from '@coorpus/rest-contract';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { createConfirmedUser, type LoggedIn, type Server } from './e2e-helpers';

const INITIAL_KEYS: readonly PinnedFieldKey[] = [
    'category',
    'status',
    'authors',
];

describe('pinned fields (e2e)', () => {
    const ownerEmail = `pinned-field-test-owner-${randomUUID()}@example.com`;
    const otherEmail = `pinned-field-test-other-${randomUUID()}@example.com`;

    let app: INestApplication;
    let server: Server;
    let prisma: PrismaService;
    let owner: LoggedIn;
    let other: LoggedIn;

    async function pinnedBy(user: LoggedIn): Promise<readonly string[]> {
        const response = await request(server)
            .get('/pinned-fields')
            .set('Authorization', `Bearer ${user.accessToken}`)
            .expect(200);

        return (response.body as PinnedFields).keys;
    }

    function pin(user: LoggedIn, keys: readonly string[]): request.Test {
        return request(server)
            .put('/pinned-fields')
            .set('Authorization', `Bearer ${user.accessToken}`)
            .send({ keys });
    }

    async function createField(
        user: LoggedIn,
        type: MetadataFieldType,
    ): Promise<MetadataField> {
        const response = await request(server)
            .post('/metadata-fields')
            .set('Authorization', `Bearer ${user.accessToken}`)
            .send({ name: `Field ${randomUUID()}`, type })
            .expect(201);

        return response.body as MetadataField;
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

    it('starts a new user with the category, status and authors', async () => {
        expect(await pinnedBy(owner)).toEqual(INITIAL_KEYS);
    });

    it('keeps the given fields in the given order, for that user only', async () => {
        const field = await createField(owner, 'text');
        const keys = [field.key, 'language', 'category'];

        await pin(owner, keys).expect(200);

        expect(await pinnedBy(owner)).toEqual(keys);
        expect(await pinnedBy(other)).toEqual(INITIAL_KEYS);
    });

    it('lets everything be unpinned', async () => {
        await pin(owner, []).expect(200);

        expect(await pinnedBy(owner)).toEqual([]);
    });

    it('unpins a custom field once it is deleted', async () => {
        const field = await createField(owner, 'text');

        await pin(owner, ['status', field.key, 'tags']).expect(200);
        await request(server)
            .delete(`/metadata-fields/${field.key}`)
            .set('Authorization', `Bearer ${owner.accessToken}`)
            .expect(204);

        expect(await pinnedBy(owner)).toEqual(['status', 'tags']);
    });

    it('refuses long text, repeated, unknown and foreign fields', async () => {
        const longText = await createField(owner, 'longText');
        const foreign = await createField(other, 'text');

        await pin(owner, INITIAL_KEYS).expect(200);

        for (const keys of [
            ['description'],
            [longText.key],
            ['status', 'status'],
            ['colour'],
            [customFieldKey(randomUUID())],
            [foreign.key],
        ]) {
            await pin(owner, keys).expect(400);
        }

        expect(await pinnedBy(owner)).toEqual(INITIAL_KEYS);
    });

    it('needs a session', async () => {
        await request(server).get('/pinned-fields').expect(401);
        await request(server)
            .put('/pinned-fields')
            .send({ keys: [] })
            .expect(401);
    });
});
