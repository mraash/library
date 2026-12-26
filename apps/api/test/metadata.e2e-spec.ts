import { randomUUID } from 'node:crypto';
import { rm } from 'node:fs/promises';
import { join } from 'node:path';

import type {
    Ebook,
    EbookListResponse,
    FilterCondition,
    MetadataField,
    MetadataFieldKey,
    MetadataFieldListResponse,
    MetadataFieldValueListResponse,
} from '@coorpus/rest-contract';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { createConfirmedUser, type LoggedIn, type Server } from './e2e-helpers';

const FIXTURE_PATH = join(__dirname, 'fixtures', 'sample.epub');

describe('e-book metadata (e2e)', () => {
    const ownerEmail = `metadata-test-owner-${randomUUID()}@example.com`;
    const otherEmail = `metadata-test-other-${randomUUID()}@example.com`;

    let app: INestApplication;
    let server: Server;
    let prisma: PrismaService;
    let owner: LoggedIn;
    let other: LoggedIn;

    /** Algebra, Biology, Chemistry: created in this order. */
    const ids: string[] = [];
    let courseKey: MetadataFieldKey;
    let courseId: string;
    let pagesId: string;

    function asOwner(test: request.Test): request.Test {
        return test.set('Authorization', `Bearer ${owner.accessToken}`);
    }

    async function list(
        filters: readonly FilterCondition[],
        sort: { sortBy: string; sortDir: 'asc' | 'desc' } = {
            sortBy: 'title',
            sortDir: 'asc',
        },
    ): Promise<string[]> {
        const response = await asOwner(
            request(server)
                .get('/ebooks')
                .query({ filters: JSON.stringify(filters), ...sort }),
        ).expect(200);

        return (response.body as EbookListResponse).items.map(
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
        owner = await createConfirmedUser(server, prisma, ownerEmail);
        other = await createConfirmedUser(server, prisma, otherEmail);

        for (const title of ['Algebra', 'Biology', 'Chemistry']) {
            const response = await asOwner(
                request(server)
                    .post('/ebooks')
                    .field('title', title)
                    .attach('file', FIXTURE_PATH),
            ).expect(201);

            ids.push((response.body as Ebook).id);
        }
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

    it('updates default fields, normalising lists and the ISBN', async () => {
        const response = await asOwner(
            request(server)
                .patch(`/ebooks/${ids[0] ?? ''}`)
                .send({
                    authors: ['Euler', 'euler', 'Gauss'],
                    year: 1770,
                    isbn: '978-0-14-044912-3',
                    language: 'de',
                    tags: ['math'],
                }),
        ).expect(200);

        expect(response.body).toMatchObject({
            title: 'Algebra',
            authors: ['Euler', 'Gauss'],
            year: 1770,
            isbn: '9780140449123',
            language: 'de',
            tags: ['math'],
            customFields: [],
        });
    });

    it('clears a field with null and leaves absent fields alone', async () => {
        const response = await asOwner(
            request(server)
                .patch(`/ebooks/${ids[0] ?? ''}`)
                .send({ language: null }),
        ).expect(200);

        expect(response.body).toMatchObject({ language: null, year: 1770 });
    });

    it('refuses a value outside its field', async () => {
        await asOwner(
            request(server)
                .patch(`/ebooks/${ids[0] ?? ''}`)
                .send({ language: 'German' }),
        ).expect(400);
    });

    it('creates custom fields', async () => {
        const course = await asOwner(
            request(server)
                .post('/metadata-fields')
                .send({
                    name: 'Course',
                    type: 'select',
                    options: ['Year 1', 'Year 2'],
                }),
        ).expect(201);

        courseKey = (course.body as MetadataField).key;
        courseId = courseKey.slice('custom:'.length);

        const pages = await asOwner(
            request(server)
                .post('/metadata-fields')
                .send({ name: 'Pages', type: 'number' }),
        ).expect(201);

        pagesId = (pages.body as MetadataField).key.slice('custom:'.length);
    });

    it('refuses a custom field named like another field', async () => {
        await asOwner(
            request(server)
                .post('/metadata-fields')
                .send({ name: 'course', type: 'text' }),
        ).expect(409);

        await asOwner(
            request(server)
                .post('/metadata-fields')
                .send({ name: 'Title', type: 'text' }),
        ).expect(400);
    });

    it('refuses a select field without options', async () => {
        await asOwner(
            request(server)
                .post('/metadata-fields')
                .send({ name: 'Level', type: 'select' }),
        ).expect(400);
    });

    it('sets custom field values', async () => {
        const response = await asOwner(
            request(server)
                .patch(`/ebooks/${ids[1] ?? ''}`)
                .send({
                    customFields: [
                        { fieldId: courseId, type: 'select', value: 'Year 1' },
                        { fieldId: pagesId, type: 'number', value: 320 },
                    ],
                }),
        ).expect(200);

        expect((response.body as Ebook).customFields).toEqual([
            { fieldId: courseId, type: 'select', value: 'Year 1' },
            { fieldId: pagesId, type: 'number', value: 320 },
        ]);

        await asOwner(
            request(server)
                .patch(`/ebooks/${ids[2] ?? ''}`)
                .send({
                    customFields: [
                        { fieldId: pagesId, type: 'number', value: 120 },
                    ],
                }),
        ).expect(200);
    });

    it('refuses a value that is not an option, or of another type', async () => {
        await asOwner(
            request(server)
                .patch(`/ebooks/${ids[1] ?? ''}`)
                .send({
                    customFields: [
                        { fieldId: courseId, type: 'select', value: 'Year 9' },
                    ],
                }),
        ).expect(400);

        await asOwner(
            request(server)
                .patch(`/ebooks/${ids[1] ?? ''}`)
                .send({
                    customFields: [
                        { fieldId: pagesId, type: 'text', value: 'many' },
                    ],
                }),
        ).expect(400);
    });

    it('filters by default and custom fields', async () => {
        expect(
            await list([
                { field: 'authors', operator: 'contains', value: 'EULER' },
            ]),
        ).toEqual(['Algebra']);

        expect(await list([{ field: 'year', operator: 'isEmpty' }])).toEqual([
            'Biology',
            'Chemistry',
        ]);

        expect(
            await list([{ field: courseKey, operator: 'is', value: 'Year 1' }]),
        ).toEqual(['Biology']);

        expect(
            await list([
                {
                    field: `custom:${pagesId}`,
                    operator: 'greaterThan',
                    value: 100,
                },
                { field: 'title', operator: 'contains', value: 'chem' },
            ]),
        ).toEqual(['Chemistry']);

        expect(
            await list([{ field: 'format', operator: 'is', value: 'epub' }]),
        ).toHaveLength(3);
    });

    it('refuses an operator or value that does not suit the field', async () => {
        await asOwner(
            request(server)
                .get('/ebooks')
                .query({
                    filters: JSON.stringify([
                        { field: 'year', operator: 'contains', value: '17' },
                    ]),
                }),
        ).expect(400);

        await asOwner(
            request(server)
                .get('/ebooks')
                .query({
                    filters: JSON.stringify([
                        { field: 'year', operator: 'is', value: 'old' },
                    ]),
                }),
        ).expect(400);
    });

    it('sorts by a custom field with empty values last', async () => {
        expect(
            await list([], { sortBy: `custom:${pagesId}`, sortDir: 'asc' }),
        ).toEqual(['Chemistry', 'Biology', 'Algebra']);

        expect(
            await list([], { sortBy: `custom:${pagesId}`, sortDir: 'desc' }),
        ).toEqual(['Biology', 'Chemistry', 'Algebra']);
    });

    it('edits several e-books at once', async () => {
        const response = await asOwner(
            request(server)
                .patch('/ebooks')
                .send({
                    ids,
                    changes: [
                        { field: 'tags', operation: 'add', value: ['science'] },
                        { field: courseKey, operation: 'set', value: 'Year 2' },
                        {
                            field: 'publisher',
                            operation: 'set',
                            value: 'Dover',
                        },
                    ],
                }),
        ).expect(200);

        expect(response.body).toEqual({ updatedCount: 3 });

        const algebra = await asOwner(
            request(server).get(`/ebooks/${ids[0] ?? ''}`),
        ).expect(200);

        expect(algebra.body).toMatchObject({
            tags: ['math', 'science'],
            publisher: 'Dover',
            customFields: [
                { fieldId: courseId, type: 'select', value: 'Year 2' },
            ],
        });

        await asOwner(
            request(server)
                .patch('/ebooks')
                .send({
                    ids: [ids[0]],
                    changes: [
                        { field: 'tags', operation: 'remove', value: ['MATH'] },
                    ],
                }),
        ).expect(200);

        const after = await asOwner(
            request(server).get(`/ebooks/${ids[0] ?? ''}`),
        ).expect(200);

        expect((after.body as Ebook).tags).toEqual(['science']);
    });

    it('refuses a bulk change the field does not allow', async () => {
        await asOwner(
            request(server)
                .patch('/ebooks')
                .send({
                    ids,
                    changes: [{ field: 'title', operation: 'clear' }],
                }),
        ).expect(400);

        await asOwner(
            request(server)
                .patch('/ebooks')
                .send({
                    ids,
                    changes: [{ field: 'year', operation: 'add', value: [1] }],
                }),
        ).expect(400);
    });

    it('lists every field with how many e-books use it', async () => {
        const response = await asOwner(
            request(server).get('/metadata-fields'),
        ).expect(200);

        const fields = (response.body as MetadataFieldListResponse).items;

        expect(fields.find((field) => field.key === 'title')).toMatchObject({
            isCustom: false,
            isGlobal: true,
            ebookCount: 3,
        });
        expect(fields.find((field) => field.key === 'year')).toMatchObject({
            ebookCount: 1,
        });
        expect(fields.find((field) => field.key === courseKey)).toMatchObject({
            name: 'Course',
            isCustom: true,
            isGlobal: false,
            ebookCount: 3,
        });
    });

    it('makes a custom field global and local again', async () => {
        for (const isGlobal of [true, false]) {
            const response = await asOwner(
                request(server)
                    .patch(`/metadata-fields/${courseKey}`)
                    .send({ isGlobal }),
            ).expect(200);

            expect(response.body).toMatchObject({ name: 'Course', isGlobal });
        }
    });

    it('makes a default field local and global again, for its user only', async () => {
        const isYearGlobal = async (user: LoggedIn): Promise<boolean> => {
            const response = await request(server)
                .get('/metadata-fields')
                .set('Authorization', `Bearer ${user.accessToken}`)
                .expect(200);

            return (response.body as MetadataFieldListResponse).items.some(
                (field) => field.key === 'year' && field.isGlobal,
            );
        };

        for (const isGlobal of [false, true]) {
            const response = await asOwner(
                request(server)
                    .patch('/metadata-fields/year')
                    .send({ isGlobal }),
            ).expect(200);

            expect(response.body).toMatchObject({
                key: 'year',
                isCustom: false,
                isGlobal,
                ebookCount: 1,
            });
            expect(await isYearGlobal(owner)).toBe(isGlobal);
            expect(await isYearGlobal(other)).toBe(true);
        }
    });

    it('refuses to rename or delete a default field', async () => {
        await asOwner(
            request(server)
                .patch('/metadata-fields/year')
                .send({ name: 'Published' }),
        ).expect(400);

        await asOwner(request(server).delete('/metadata-fields/year')).expect(
            400,
        );
    });

    it('browses the values of a field', async () => {
        const response = await asOwner(
            request(server).get('/metadata-fields/tags/values'),
        ).expect(200);

        expect((response.body as MetadataFieldValueListResponse).items).toEqual(
            [{ value: 'science', ebookCount: 3 }],
        );
    });

    it('refuses to remove an option still in use', async () => {
        await asOwner(
            request(server)
                .patch(`/metadata-fields/${courseKey}`)
                .send({ options: ['Year 1'] }),
        ).expect(409);
    });

    it('keeps another user out', async () => {
        await request(server)
            .patch('/ebooks')
            .set('Authorization', `Bearer ${other.accessToken}`)
            .send({
                ids,
                changes: [{ field: 'publisher', operation: 'clear' }],
            })
            .expect(404);

        await request(server)
            .delete(`/metadata-fields/${courseKey}`)
            .set('Authorization', `Bearer ${other.accessToken}`)
            .expect(404);
    });

    it('deletes a custom field with its values', async () => {
        await asOwner(
            request(server).delete(`/metadata-fields/${courseKey}`),
        ).expect(204);

        const algebra = await asOwner(
            request(server).get(`/ebooks/${ids[0] ?? ''}`),
        ).expect(200);

        expect((algebra.body as Ebook).customFields).toEqual([]);
    });
});
