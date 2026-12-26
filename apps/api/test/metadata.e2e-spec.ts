import { randomUUID } from 'node:crypto';
import { readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';

import {
    type Ebook,
    type EbookListResponse,
    type FileMetadataPreview,
    type FilterCondition,
    LONG_TEXT_START_LENGTH,
    type MetadataField,
    type MetadataFieldKey,
    type MetadataFieldListResponse,
    type MetadataFieldState,
    type MetadataFieldValueListResponse,
} from '@coorpus/rest-contract';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { createConfirmedUser, type LoggedIn, type Server } from './e2e-helpers';

const FIXTURE_PATH = join(__dirname, 'fixtures', 'sample.epub');

/** Holds a publisher, and a custom field "shelf". */
const FB2_FILE = `<?xml version="1.0" encoding="UTF-8"?>
<FictionBook xmlns="http://www.gribuser.ru/xml/fictionbook/2.0">
    <description>
        <title-info>
            <book-title>Meditations</book-title>
            <lang>en</lang>
        </title-info>
        <publish-info>
            <publisher>Penguin</publisher>
            <year>1964</year>
        </publish-info>
        <custom-info info-type="shelf">Upper left</custom-info>
    </description>
    <body><section><p>Text</p></section></body>
</FictionBook>`;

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
        await asOwner(
            request(server)
                .patch('/metadata-fields/language')
                .send({ options: ['de'] }),
        ).expect(200);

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
                            value: ['Dover'],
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
            publisher: ['Dover'],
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

    describe('the state of a field', () => {
        let emptyId: string;

        async function change(
            key: MetadataFieldKey,
            state: MetadataFieldState,
        ): Promise<MetadataField> {
            const response = await asOwner(
                request(server)
                    .patch(`/metadata-fields/${key}`)
                    .send({ state }),
            ).expect(200);

            return response.body as MetadataField;
        }

        async function upload(): Promise<Ebook> {
            const response = await asOwner(
                request(server)
                    .post('/ebooks')
                    .attach('file', Buffer.from(FB2_FILE), 'a.fb2'),
            ).expect(201);

            return response.body as Ebook;
        }

        async function preview(): Promise<FileMetadataPreview> {
            const response = await asOwner(
                request(server)
                    .post(`/ebooks/${emptyId}/file/preview`)
                    .attach('file', Buffer.from(FB2_FILE), 'a.fb2'),
            );

            return response.body as FileMetadataPreview;
        }

        function storedFile(ebookId: string): Promise<string> {
            return readFile(
                join(process.cwd(), 'storage', owner.userId, `${ebookId}.fb2`),
                'utf8',
            );
        }

        async function removeEbook(ebookId: string): Promise<void> {
            await asOwner(request(server).delete(`/ebooks/${ebookId}`)).expect(
                204,
            );
        }

        async function findField(name: string): Promise<MetadataField> {
            const response = await asOwner(
                request(server).get('/metadata-fields'),
            ).expect(200);
            const field = (
                response.body as MetadataFieldListResponse
            ).items.find((item) => item.name === name);

            if (field === undefined) {
                throw new Error(`No field is named ${name}`);
            }

            return field;
        }

        beforeAll(async () => {
            const response = await asOwner(
                request(server).post('/ebooks/empty').send({ title: 'Empty' }),
            ).expect(201);

            emptyId = (response.body as Ebook).id;
        });

        afterAll(async () => {
            await removeEbook(emptyId);
        });

        it('cannot change for the title, nor be disabled for a custom field', async () => {
            for (const [key, state] of [
                ['title', 'disabled'],
                ['title', 'blocked'],
                [courseKey, 'disabled'],
            ] as const) {
                await asOwner(
                    request(server)
                        .patch(`/metadata-fields/${key}`)
                        .send({ state }),
                ).expect(400);
            }
        });

        it('deletes the values of a field being disabled, files included', async () => {
            const foreign = await request(server)
                .post('/ebooks/empty')
                .set('Authorization', `Bearer ${other.accessToken}`)
                .send({ title: 'Foreign', publisher: ['Dover'] })
                .expect(201);
            const uploaded = await upload();

            expect(uploaded.publisher).toEqual(['Penguin']);
            expect(await change('publisher', 'disabled')).toMatchObject({
                state: 'disabled',
                ebookCount: 0,
            });
            expect(await storedFile(uploaded.id)).not.toContain('Penguin');
            expect(await change('publisher', 'active')).toMatchObject({
                state: 'active',
                ebookCount: 0,
            });

            const kept = await request(server)
                .get(`/ebooks/${(foreign.body as Ebook).id}`)
                .set('Authorization', `Bearer ${other.accessToken}`)
                .expect(200);

            expect((kept.body as Ebook).publisher).toEqual(['Dover']);

            await removeEbook(uploaded.id);
        });

        it('deletes the values of a list field too', async () => {
            expect((await findField('Authors')).ebookCount).toBeGreaterThan(0);
            expect(await change('authors', 'disabled')).toMatchObject({
                ebookCount: 0,
            });

            const algebra = await asOwner(
                request(server).get(`/ebooks/${ids[0] ?? ''}`),
            ).expect(200);

            expect(algebra.body).toMatchObject({
                title: 'Algebra',
                authors: [],
            });

            await change('authors', 'active');
        });

        it('takes no value of a disabled field from a file, but leaves it there', async () => {
            await change('publisher', 'disabled');

            const uploaded = await upload();

            expect(uploaded).toMatchObject({
                title: 'Meditations',
                publisher: [],
                year: 1964,
            });
            expect(await storedFile(uploaded.id)).toBe(FB2_FILE);
            expect(await preview()).toMatchObject({
                publisher: [],
                year: 1964,
            });

            await change('publisher', 'active');
            expect(await preview()).toMatchObject({ publisher: ['Penguin'] });
            await removeEbook(uploaded.id);
        });

        it('deletes the values of a blocked field, from new files too', async () => {
            // The file names it "shelf"; the letter case does not matter.
            const earlier = await upload();
            const shelfKey = (await findField('shelf')).key;

            await asOwner(
                request(server)
                    .patch(`/metadata-fields/${shelfKey}`)
                    .send({ name: 'Shelf' }),
            ).expect(200);
            expect((await findField('Shelf')).ebookCount).toBe(1);

            for (const key of ['publisher', shelfKey] as const) {
                expect(await change(key, 'blocked')).toMatchObject({
                    state: 'blocked',
                    ebookCount: 0,
                });
            }

            const cleared = await storedFile(earlier.id);

            expect(cleared).toContain('1964');
            expect(cleared).not.toContain('Penguin');
            expect(cleared).not.toContain('Upper left');

            const uploaded = await upload();
            const file = await storedFile(uploaded.id);

            expect(uploaded).toMatchObject({
                publisher: [],
                year: 1964,
                customFields: [],
            });
            expect(file).toContain('1964');
            expect(file).not.toContain('Penguin');
            expect(file).not.toContain('Upper left');
            expect(await preview()).toMatchObject({
                publisher: [],
                customFields: [],
            });

            await asOwner(
                request(server)
                    .put(`/ebooks/${emptyId}/file`)
                    .field(
                        'choices',
                        JSON.stringify({
                            defaultFields: ['publisher', 'year'],
                            customFields: ['shelf'],
                            cover: 'file',
                            coverPlacement: 'add',
                        }),
                    )
                    .attach('file', Buffer.from(FB2_FILE), 'a.fb2'),
            ).expect(200);

            const attached = await storedFile(emptyId);

            expect(attached).toContain('1964');
            expect(attached).not.toContain('Penguin');
            expect(attached).not.toContain('Upper left');

            for (const key of ['publisher', shelfKey] as const) {
                expect(await change(key, 'active')).toMatchObject({
                    state: 'active',
                    ebookCount: 0,
                });
            }

            const again = await upload();

            expect(again).toMatchObject({
                publisher: ['Penguin'],
                customFields: [{ value: 'Upper left' }],
            });

            for (const ebookId of [earlier.id, uploaded.id, again.id]) {
                await removeEbook(ebookId);
            }

            await asOwner(
                request(server).delete(`/metadata-fields/${shelfKey}`),
            ).expect(204);
        });

        it('changes a field from disabled to blocked', async () => {
            await change('publisher', 'disabled');
            expect(await change('publisher', 'blocked')).toMatchObject({
                state: 'blocked',
            });
            expect(await change('publisher', 'active')).toMatchObject({
                state: 'active',
            });
        });
    });

    it('browses long texts by their start', async () => {
        const start = 'x'.repeat(LONG_TEXT_START_LENGTH);

        for (const [index, description] of [
            `${start}yz`,
            `${start}y, and on`,
            'Short',
        ].entries()) {
            await asOwner(
                request(server)
                    .patch(`/ebooks/${ids[index] ?? ''}`)
                    .send({ description }),
            ).expect(200);
        }

        const response = await asOwner(
            request(server).get('/metadata-fields/description/values'),
        ).expect(200);

        expect((response.body as MetadataFieldValueListResponse).items).toEqual(
            [
                { value: 'Short', aliases: [], ebookCount: 1 },
                { value: `${start}y`, aliases: [], ebookCount: 2 },
            ],
        );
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
            [{ value: 'science', aliases: [], ebookCount: 3 }],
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
