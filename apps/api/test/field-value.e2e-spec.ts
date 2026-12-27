import { randomUUID } from 'node:crypto';
import { readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';

import {
    ALIAS_HAS_ALIASES_MESSAGE,
    ALIAS_IN_USE_MESSAGE,
    ALIAS_TAKEN_MESSAGE,
    type CreateMetadataFieldInput,
    type Ebook,
    type EbookListResponse,
    type FilterCondition,
    type ListedValue,
    type MetadataField,
    type MetadataFieldKey,
    type MetadataFieldValue,
    type MetadataFieldValueListResponse,
    NOT_CONVERTIBLE_MESSAGE,
    type PinnedFields,
    SELECT_NEEDS_OPTION_MESSAGE,
    TYPE_WITHOUT_ALIASES_MESSAGE,
    type UpdateMetadataFieldRequest,
    VALUE_TAKEN_MESSAGE,
} from '@coorpus/rest-contract';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { createConfirmedUser, type LoggedIn, type Server } from './e2e-helpers';

const FULL_NAME = 'Ярослав Пеликан';
const SHORT_NAME = 'Я. Пеликан';

function fb2(title: string, customInfo: string): string {
    return `<?xml version="1.0" encoding="UTF-8"?>
<FictionBook xmlns="http://www.gribuser.ru/xml/fictionbook/2.0">
    <description>
        <title-info>
            <book-title>${title}</book-title>
            <lang>en</lang>
        </title-info>
        ${customInfo}
    </description>
    <body><section><p>Text</p></section></body>
</FictionBook>`;
}

describe('values of a field (e2e)', () => {
    const email = `field-value-test-${randomUUID()}@example.com`;
    const otherEmail = `field-value-test-other-${randomUUID()}@example.com`;

    let app: INestApplication;
    let server: Server;
    let prisma: PrismaService;
    let owner: LoggedIn;
    let other: LoggedIn;

    function asOwner(test: request.Test): request.Test {
        return test.set('Authorization', `Bearer ${owner.accessToken}`);
    }

    async function createField(
        input: CreateMetadataFieldInput,
    ): Promise<MetadataField> {
        const response = await asOwner(
            request(server).post('/metadata-fields').send(input),
        ).expect(201);

        return response.body as MetadataField;
    }

    function updateField(
        key: MetadataFieldKey,
        change: UpdateMetadataFieldRequest,
    ): request.Test {
        return asOwner(
            request(server).patch(`/metadata-fields/${key}`).send(change),
        );
    }

    function replaceAliases(
        key: MetadataFieldKey,
        value: string,
        aliases: readonly string[],
    ): request.Test {
        return replaceValue(key, value, value, aliases);
    }

    function replaceValue(
        key: MetadataFieldKey,
        value: ListedValue,
        newValue: ListedValue,
        aliases: readonly string[],
        merge = false,
    ): request.Test {
        return asOwner(
            request(server)
                .put(`/metadata-fields/${key}/values`)
                .send({ value, newValue, aliases, merge }),
        );
    }

    function mergeValues(
        key: MetadataFieldKey,
        values: readonly string[],
        target: string,
    ): request.Test {
        return asOwner(
            request(server)
                .post(`/metadata-fields/${key}/values/merge`)
                .send({ values, target }),
        );
    }

    function deleteValues(
        key: MetadataFieldKey,
        values: readonly ListedValue[],
    ): request.Test {
        return asOwner(
            request(server)
                .post(`/metadata-fields/${key}/values/delete`)
                .send({ values }),
        );
    }

    async function setLanguages(codes: string[]): Promise<void> {
        await updateField('language', { options: codes }).expect(200);
    }

    async function storedFile(id: string): Promise<string> {
        return readFile(
            join(process.cwd(), 'storage', owner.userId, `${id}.fb2`),
            'utf8',
        );
    }

    async function createEbook(input: object): Promise<Ebook> {
        const response = await asOwner(
            request(server).post('/ebooks/empty').send(input),
        ).expect(201);

        return response.body as Ebook;
    }

    async function upload(content: string): Promise<Ebook> {
        const response = await asOwner(
            request(server)
                .post('/ebooks')
                .attach('file', Buffer.from(content), 'a.fb2'),
        ).expect(201);

        return response.body as Ebook;
    }

    async function findEbook(id: string): Promise<Ebook> {
        const response = await asOwner(
            request(server).get(`/ebooks/${id}`),
        ).expect(200);

        return response.body as Ebook;
    }

    async function values(
        key: MetadataFieldKey,
    ): Promise<readonly MetadataFieldValue[]> {
        const response = await asOwner(
            request(server).get(`/metadata-fields/${key}/values`),
        ).expect(200);

        return (response.body as MetadataFieldValueListResponse).items;
    }

    async function titles(filter: FilterCondition): Promise<string[]> {
        const response = await asOwner(
            request(server)
                .get('/ebooks')
                .query({
                    filters: JSON.stringify([filter]),
                    sortBy: 'title',
                    sortDir: 'asc',
                }),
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
        owner = await createConfirmedUser(server, prisma, email);
        other = await createConfirmedUser(server, prisma, otherEmail);
    });

    beforeEach(async () => {
        await prisma.ebook.deleteMany({ where: { userId: owner.userId } });
        await prisma.metadataField.deleteMany({
            where: { userId: owner.userId },
        });
        await prisma.fieldValueAlias.deleteMany({
            where: { userId: owner.userId },
        });
        await prisma.user.update({
            where: { id: owner.userId },
            data: { languages: [] },
        });
    });

    afterAll(async () => {
        await prisma.user.deleteMany({
            where: { email: { in: [email, otherEmail] } },
        });
        await rm(join(process.cwd(), 'storage', owner.userId), {
            recursive: true,
            force: true,
        });
        await app.close();
    });

    describe('the type of a field', () => {
        async function shelfFrom(...texts: string[]): Promise<{
            readonly key: MetadataFieldKey;
            readonly ebooks: readonly Ebook[];
        }> {
            const ebooks: Ebook[] = [];

            for (const [index, text] of texts.entries()) {
                ebooks.push(
                    await upload(
                        fb2(
                            `Book ${String(index)}`,
                            `<custom-info info-type="Shelf">${text}</custom-info>`,
                        ),
                    ),
                );
            }

            const fieldId = ebooks[0]?.customFields[0]?.fieldId ?? '';

            return { key: `custom:${fieldId}`, ebooks };
        }

        it('changes with the values of the e-books and their files', async () => {
            const { key, ebooks } = await shelfFrom('yes', 'No');
            const response = await updateField(key, { type: 'boolean' }).expect(
                200,
            );

            expect(response.body).toMatchObject({
                name: 'Shelf',
                type: 'boolean',
                ebookCount: 2,
            });

            const [first, second] = ebooks.map((ebook) => ebook.id);

            expect((await findEbook(first ?? '')).customFields).toMatchObject([
                { type: 'boolean', value: true },
            ]);
            expect((await findEbook(second ?? '')).customFields).toMatchObject([
                { type: 'boolean', value: false },
            ]);
            expect(
                await readFile(
                    join(
                        process.cwd(),
                        'storage',
                        owner.userId,
                        `${first ?? ''}.fb2`,
                    ),
                    'utf8',
                ),
            ).toContain('<custom-info info-type="Shelf">true</custom-info>');
        });

        it('stays, with every value, when one value cannot be converted', async () => {
            const { key, ebooks } = await shelfFrom('12', 'abc');
            const response = await updateField(key, {
                name: 'Number',
                type: 'number',
            }).expect(409);

            expect(response.body).toMatchObject({
                message: NOT_CONVERTIBLE_MESSAGE,
            });
            expect(
                (await findEbook(ebooks[0]?.id ?? '')).customFields,
            ).toMatchObject([{ type: 'text', value: '12' }]);
        });

        it('makes the values options of a select field', async () => {
            const { key } = await shelfFrom('B', 'A', 'B');
            const response = await updateField(key, {
                type: 'select',
                options: ['C'],
            }).expect(200);
            const field = response.body as MetadataField;

            expect(field.type).toBe('select');
            expect([...field.options].sort()).toEqual(['A', 'B', 'C']);

            const back = await updateField(key, { type: 'text' }).expect(200);

            expect(back.body).toMatchObject({ type: 'text', options: [] });
        });

        it('needs an option for a select field without values', async () => {
            const { key } = await createField({ name: 'Level', type: 'text' });
            const response = await updateField(key, { type: 'select' }).expect(
                400,
            );

            expect(response.body).toMatchObject({
                message: SELECT_NEEDS_OPTION_MESSAGE,
            });
        });

        it('unpins a field that becomes a long text', async () => {
            const { key } = await createField({ name: 'Notes', type: 'text' });

            await asOwner(
                request(server)
                    .put('/pinned-fields')
                    .send({ keys: ['authors', key] }),
            ).expect(200);
            await updateField(key, { type: 'longText' }).expect(200);

            const pinned = await asOwner(
                request(server).get('/pinned-fields'),
            ).expect(200);

            expect((pinned.body as PinnedFields).keys).toEqual(['authors']);
        });

        it('cannot change for a default field, nor to a type without aliases', async () => {
            await updateField('year', { type: 'text' }).expect(400);

            const { key } = await createField({
                name: 'Level',
                type: 'select',
                options: ['Beginner'],
            });

            await replaceAliases(key, 'Beginner', ['Novice']).expect(204);

            const response = await updateField(key, { type: 'text' }).expect(
                409,
            );

            expect(response.body).toMatchObject({
                message: TYPE_WITHOUT_ALIASES_MESSAGE,
            });

            await updateField(key, { type: 'list' }).expect(200);
            expect(await values(key)).toEqual([
                { value: 'Beginner', aliases: ['Novice'], ebookCount: 0 },
            ]);
        });
    });

    describe('the default fields', () => {
        it('take any language, and list it from then on', async () => {
            await asOwner(
                request(server)
                    .post('/ebooks/empty')
                    .send({ title: 'Unknown', language: 'qq' }),
            ).expect(400);
            await createEbook({ title: 'Iliad', language: 'grc' });
            await createEbook({ title: 'Aeneid', language: 'la' });

            expect(
                await titles({
                    field: 'language',
                    operator: 'isNot',
                    value: 'la',
                }),
            ).toEqual(['Iliad']);
            expect(await values('language')).toEqual([
                { value: 'grc', aliases: [], ebookCount: 1 },
                { value: 'la', aliases: [], ebookCount: 1 },
            ]);
        });

        it('have the languages the user gives, by any code of theirs', async () => {
            const response = await updateField('language', {
                options: ['lav', 'en-US', 'en', 'grc'],
            }).expect(200);

            expect(response.body).toMatchObject({
                options: ['lv', 'en', 'grc'],
            });
            expect(await values('language')).toEqual([
                { value: 'en', aliases: [], ebookCount: 0 },
                { value: 'grc', aliases: [], ebookCount: 0 },
                { value: 'lv', aliases: [], ebookCount: 0 },
            ]);

            await updateField('language', { options: ['English'] }).expect(400);
            await updateField('tags', { options: ['a'] }).expect(400);
            await updateField('language', { type: 'text' }).expect(400);
        });

        it('get the language of an uploaded file, once', async () => {
            await setLanguages(['la']);
            await upload(fb2('First', ''));
            await upload(fb2('Second', ''));

            expect(await values('language')).toEqual([
                { value: 'en', aliases: [], ebookCount: 2 },
                { value: 'la', aliases: [], ebookCount: 0 },
            ]);
        });

        it('list a language given to an e-book later or in bulk', async () => {
            const { id } = await createEbook({ title: 'Aeneid' });

            await asOwner(
                request(server).patch(`/ebooks/${id}`).send({ language: 'la' }),
            ).expect(200);
            await asOwner(
                request(server)
                    .patch('/ebooks')
                    .send({
                        ids: [id],
                        changes: [
                            {
                                field: 'language',
                                operation: 'set',
                                value: 'grc',
                            },
                        ],
                    }),
            ).expect(200);

            expect(await values('language')).toEqual([
                { value: 'grc', aliases: [], ebookCount: 1 },
                { value: 'la', aliases: [], ebookCount: 0 },
            ]);
        });

        it('keep a language some e-book has', async () => {
            await setLanguages(['en', 'la']);
            await createEbook({ title: 'Aeneid', language: 'la' });

            await updateField('language', { options: ['en'] }).expect(409);
            expect(
                (await values('language')).map((item) => item.value),
            ).toEqual(['en', 'la']);

            await updateField('language', { options: ['la'] }).expect(200);
        });

        it('hold several publishers', async () => {
            await createEbook({
                title: 'Joint',
                publisher: ['Farrar, Straus and Giroux', 'Penguin'],
            });

            expect(
                await titles({
                    field: 'publisher',
                    operator: 'contains',
                    value: 'penguin',
                }),
            ).toEqual(['Joint']);
        });
    });

    describe('a changed value', () => {
        it('changes on the e-books that hold it, and in their files', async () => {
            const uploaded = await upload(
                fb2(
                    'Uploaded',
                    '<custom-info info-type="Shelf">Old</custom-info>',
                ),
            );
            const key: MetadataFieldKey = `custom:${uploaded.customFields[0]?.fieldId ?? ''}`;
            const other = await createEbook({ title: 'Other', tags: ['b'] });

            await updateField(key, { type: 'list' }).expect(200);
            await replaceValue(key, 'Old', ' New, 2nd ', []).expect(204);

            const changed = await findEbook(uploaded.id);

            expect(changed.customFields).toMatchObject([
                { type: 'list', value: ['New, 2nd'] },
            ]);
            expect(changed.updatedAt > uploaded.updatedAt).toBe(true);
            expect(await storedFile(uploaded.id)).toContain(
                '<custom-info info-type="Shelf">New, 2nd</custom-info>',
            );
            expect((await findEbook(other.id)).updatedAt).toBe(other.updatedAt);
        });

        it('keeps its place in a default list, and its aliases', async () => {
            const full = await createEbook({
                title: 'Full',
                authors: ['A', 'Jon', 'Z'],
            });
            const short = await createEbook({
                title: 'Short',
                authors: ['J.'],
            });

            await replaceAliases('authors', 'Jon', ['J.']).expect(204);
            await replaceValue('authors', 'Jon', 'John', ['J.']).expect(204);

            expect((await findEbook(full.id)).authors).toEqual([
                'A',
                'John',
                'Z',
            ]);
            expect((await findEbook(short.id)).authors).toEqual(['J.']);
            expect(await values('authors')).toEqual([
                { value: 'A', aliases: [], ebookCount: 1 },
                { value: 'John', aliases: ['J.'], ebookCount: 2 },
                { value: 'Z', aliases: [], ebookCount: 1 },
            ]);
        });

        it('can change its letter case only', async () => {
            const ebook = await createEbook({ title: 'Book', tags: ['greek'] });

            await replaceValue('tags', 'greek', 'Greek', []).expect(204);
            expect((await findEbook(ebook.id)).tags).toEqual(['Greek']);
        });

        it('can change places with its alias, leaving the e-books', async () => {
            const full = await createEbook({
                title: 'Full',
                authors: [FULL_NAME],
            });
            const short = await createEbook({
                title: 'Short',
                authors: [SHORT_NAME],
            });

            await replaceAliases('authors', FULL_NAME, [SHORT_NAME]).expect(
                204,
            );
            await replaceValue('authors', FULL_NAME, SHORT_NAME, [
                FULL_NAME,
            ]).expect(204);

            expect((await findEbook(full.id)).authors).toEqual([FULL_NAME]);
            expect((await findEbook(short.id)).authors).toEqual([SHORT_NAME]);
            expect(await values('authors')).toEqual([
                { value: SHORT_NAME, aliases: [FULL_NAME], ebookCount: 2 },
            ]);
        });

        it('takes over an alias that is no longer one', async () => {
            const ebook = await createEbook({
                title: 'Book',
                authors: ['Jon', 'j.'],
            });

            await replaceAliases('authors', 'Jon', ['J.']).expect(204);
            await replaceValue('authors', 'Jon', 'J.', []).expect(204);

            expect((await findEbook(ebook.id)).authors).toEqual(['J.']);
            expect(await values('authors')).toEqual([
                { value: 'J.', aliases: [], ebookCount: 1 },
            ]);
        });

        it('cannot take the name of another value unless they merge', async () => {
            const ebook = await createEbook({
                title: 'Book',
                authors: ['A', 'B'],
            });

            await replaceAliases('authors', 'B', ['b.']).expect(204);

            for (const name of ['b', 'B.']) {
                const taken = await replaceValue(
                    'authors',
                    'A',
                    name,
                    [],
                ).expect(409);

                expect(taken.body).toMatchObject({
                    message: VALUE_TAKEN_MESSAGE,
                });
            }

            expect((await findEbook(ebook.id)).authors).toEqual(['A', 'B']);
        });

        it('merges with the value that has the name, aliases too', async () => {
            const both = await createEbook({
                title: 'Both',
                authors: ['Jon', 'X', 'John'],
            });
            const one = await createEbook({ title: 'One', authors: ['Jon'] });

            await createEbook({ title: 'Alias', authors: ['j.'] });
            await replaceAliases('authors', 'Jon', ['J.']).expect(204);
            await replaceAliases('authors', 'John', ['Johnny']).expect(204);
            await replaceValue('authors', 'Jon', 'john', ['J.'], true).expect(
                204,
            );

            // The name stays as the other value has it.
            expect((await findEbook(both.id)).authors).toEqual(['John', 'X']);
            expect((await findEbook(one.id)).authors).toEqual(['John']);
            expect(await values('authors')).toEqual([
                { value: 'John', aliases: ['J.', 'Johnny'], ebookCount: 3 },
                { value: 'X', aliases: [], ebookCount: 1 },
            ]);
        });

        it('merges by an alias of the other value', async () => {
            const ebook = await createEbook({ title: 'A', authors: ['Jon'] });

            await createEbook({ title: 'B', authors: ['John'] });
            await replaceAliases('authors', 'John', ['J.']).expect(204);
            await replaceValue('authors', 'Jon', 'j.', [], true).expect(204);

            expect((await findEbook(ebook.id)).authors).toEqual(['J.']);
            expect(await values('authors')).toEqual([
                { value: 'John', aliases: ['J.'], ebookCount: 2 },
            ]);
        });

        it('merges options of a select field', async () => {
            const { key } = await createField({
                name: 'Level',
                type: 'select',
                options: ['Beginner', 'Novice', 'Expert'],
            });
            const uploaded = await upload(
                fb2(
                    'Uploaded',
                    '<custom-info info-type="Level">Beginner</custom-info>',
                ),
            );

            await replaceAliases(key, 'Expert', ['Master']).expect(204);
            await replaceValue(key, 'Beginner', 'Novice', [], true).expect(204);
            expect((await findEbook(uploaded.id)).customFields).toMatchObject([
                { value: 'Novice' },
            ]);
            // By an alias, which does not become an option.
            await replaceValue(key, 'Novice', 'Master', [], true).expect(204);
            expect((await findEbook(uploaded.id)).customFields).toMatchObject([
                { value: 'Master' },
            ]);
            expect(await values(key)).toEqual([
                { value: 'Expert', aliases: ['Master'], ebookCount: 1 },
            ]);
            expect(
                await prisma.metadataField.findFirst({
                    where: { userId: owner.userId, name: 'Level' },
                }),
            ).toMatchObject({ options: ['Expert'] });
        });

        it('changes the option of a select field', async () => {
            const { key } = await createField({
                name: 'Level',
                type: 'select',
                options: ['Beginner', 'Expert'],
            });
            const uploaded = await upload(
                fb2(
                    'Uploaded',
                    '<custom-info info-type="Level">Beginner</custom-info>',
                ),
            );

            await replaceValue(key, 'Beginner', 'Novice', []).expect(204);
            // An option no e-book holds changes too.
            await replaceValue(key, 'Expert', 'Master', []).expect(204);

            expect((await findEbook(uploaded.id)).customFields).toMatchObject([
                { type: 'select', value: 'Novice' },
            ]);
            expect(
                await prisma.metadataField.findFirst({
                    where: { userId: owner.userId, name: 'Level' },
                }),
            ).toMatchObject({ options: ['Novice', 'Master'] });
            expect(await storedFile(uploaded.id)).toContain(
                '<custom-info info-type="Level">Novice</custom-info>',
            );
        });

        it('puts another language in the place of one', async () => {
            await setLanguages(['ru']);
            const ebook = await upload(fb2('Book', ''));

            await replaceValue('language', 'en', 'Latvian', []).expect(400);
            await replaceValue('language', 'en', 'lav', []).expect(204);
            expect(await values('language')).toEqual([
                { value: 'lv', aliases: [], ebookCount: 1 },
                { value: 'ru', aliases: [], ebookCount: 0 },
            ]);
            expect(await storedFile(ebook.id)).toContain('<lang>lv</lang>');

            await replaceValue('language', 'lv', 'ru', []).expect(409);
            await replaceValue('language', 'lv', 'ru', [], true).expect(204);
            expect(await values('language')).toEqual([
                { value: 'ru', aliases: [], ebookCount: 1 },
            ]);
            expect(await findEbook(ebook.id)).toMatchObject({ language: 'ru' });
        });

        it('suits a select or list field, and the e-books of its user', async () => {
            await createEbook({
                title: 'Book',
                tags: ['a'],
                publisher: ['P'],
            });
            await replaceValue('title', 'Book', 'Tome', []).expect(400);
            await replaceValue('tags', 'a', ' ', []).expect(400);
            await replaceValue('tags', 'a', 'x'.repeat(201), []).expect(400);
            await replaceValue('publisher', 'P', 'x'.repeat(201), []).expect(
                204,
            );
            await request(server)
                .put('/metadata-fields/tags/values')
                .set('Authorization', `Bearer ${other.accessToken}`)
                .send({ value: 'a', newValue: 'b', aliases: [], merge: false })
                .expect(400);
            expect(await values('tags')).toEqual([
                { value: 'a', aliases: [], ebookCount: 1 },
            ]);
        });
    });

    describe('a value of a field of another type', () => {
        it('is replaced on the e-books and in their files', async () => {
            const { id } = await upload(
                fb2('Book', '<custom-info info-type="Shelf">Old</custom-info>'),
            );
            const fieldId = (await findEbook(id)).customFields[0]?.fieldId;
            const key: MetadataFieldKey = `custom:${fieldId ?? ''}`;

            await replaceValue(key, 'Old', 'New', []).expect(204);
            expect((await findEbook(id)).customFields).toMatchObject([
                { value: 'New' },
            ]);
            expect(await storedFile(id)).toContain(
                '<custom-info info-type="Shelf">New</custom-info>',
            );
        });

        it('may be of any custom type', async () => {
            const changes = [
                { type: 'number', text: '2.5', newValue: 3 },
                { type: 'date', text: '2020-01-31', newValue: '2021-02-28' },
                { type: 'boolean', text: 'yes', newValue: false },
                { type: 'longText', text: 'Old', newValue: 'x'.repeat(150) },
            ] as const;

            for (const { type, text, newValue } of changes) {
                const { key } = await createField({ name: type, type });
                const { id } = await upload(
                    fb2(
                        'Book',
                        `<custom-info info-type="${type}">${text}</custom-info>`,
                    ),
                );
                const value = (await values(key))[0]?.value ?? '';

                await replaceValue(key, value, newValue, []).expect(204);
                expect((await findEbook(id)).customFields).toMatchObject([
                    { value: newValue },
                ]);
            }
        });

        it('merges with the same value only when allowed', async () => {
            const ebook = await createEbook({ title: 'A', year: 2000 });

            await createEbook({ title: 'B', year: 2001 });

            const taken = await replaceValue('year', 2000, 2001, []).expect(
                409,
            );

            expect(taken.body).toMatchObject({ message: VALUE_TAKEN_MESSAGE });
            await replaceValue('year', 2000, 2001, [], true).expect(204);
            expect((await findEbook(ebook.id)).year).toBe(2001);
            expect(await values('year')).toEqual([
                { value: 2001, aliases: [], ebookCount: 2 },
            ]);
        });

        it('has to suit the field, and be held whole', async () => {
            const start = 'x'.repeat(150);

            await createEbook({
                title: 'A',
                year: 2000,
                series: 'S',
                description: start,
            });

            const listed = (await values('description'))[0]?.value ?? '';

            await replaceValue('year', 2000, 'soon', []).expect(400);
            await replaceValue('year', 2000, 2000.5, []).expect(400);
            await replaceValue('year', 1999, 2001, []).expect(400);
            await replaceValue('series', 'S', 'T', ['U']).expect(400);
            await replaceValue('description', listed, 'New', []).expect(400);
            await replaceValue('series', 'S', 's', []).expect(204);
            expect(await values('series')).toEqual([
                { value: 's', aliases: [], ebookCount: 1 },
            ]);
        });
    });

    describe('several values merged', () => {
        it('become the target, their aliases too', async () => {
            const all = await createEbook({
                title: 'All',
                authors: ['Jon', 'X', 'John', 'Johan'],
            });
            const one = await createEbook({ title: 'One', authors: ['Johan'] });
            const alias = await createEbook({
                title: 'Alias',
                authors: ['J.'],
            });

            await replaceAliases('authors', 'Jon', ['J.']).expect(204);
            await replaceAliases('authors', 'John', ['Johnny']).expect(204);
            await mergeValues('authors', ['Jon', 'Johan'], 'John').expect(204);

            expect((await findEbook(all.id)).authors).toEqual(['John', 'X']);
            expect((await findEbook(one.id)).authors).toEqual(['John']);
            expect((await findEbook(alias.id)).authors).toEqual(['J.']);
            expect(await values('authors')).toEqual([
                { value: 'John', aliases: ['J.', 'Johnny'], ebookCount: 3 },
                { value: 'X', aliases: [], ebookCount: 1 },
            ]);
        });

        it('leave one option of a select field, in the files too', async () => {
            const { key } = await createField({
                name: 'Level',
                type: 'select',
                options: ['Beginner', 'Novice', 'Expert'],
            });
            const uploaded = await upload(
                fb2(
                    'Uploaded',
                    '<custom-info info-type="Level">Beginner</custom-info>',
                ),
            );

            await mergeValues(key, ['Beginner', 'Novice'], 'Expert').expect(
                204,
            );
            expect(await values(key)).toEqual([
                { value: 'Expert', aliases: [], ebookCount: 1 },
            ]);
            expect(await storedFile(uploaded.id)).toContain(
                '<custom-info info-type="Level">Expert</custom-info>',
            );
        });

        it('leave one language', async () => {
            await setLanguages(['en', 'lv', 'ru']);
            const ebook = await createEbook({ title: 'A', language: 'lv' });

            await mergeValues('language', ['en', 'lv'], 'ru').expect(204);
            expect(await findEbook(ebook.id)).toMatchObject({ language: 'ru' });
            expect(await values('language')).toEqual([
                { value: 'ru', aliases: [], ebookCount: 1 },
            ]);
        });

        it('are values of a select or list field', async () => {
            await createEbook({ title: 'A', tags: ['a', 'b'], series: 'S' });
            await mergeValues('tags', ['a', 'c'], 'b').expect(400);
            await mergeValues('tags', ['a'], 'c').expect(400);
            await mergeValues('tags', ['a', 'b'], 'b').expect(400);
            await mergeValues('series', ['S'], 'T').expect(400);
            expect(await values('tags')).toHaveLength(2);
        });
    });

    describe('deleted values', () => {
        it('leave a list with the other items, aliases gone too', async () => {
            const both = await createEbook({
                title: 'Both',
                authors: ['A', 'B', 'C'],
            });
            const alias = await createEbook({
                title: 'Alias',
                authors: ['a.'],
            });

            await replaceAliases('authors', 'A', ['A.']).expect(204);
            await deleteValues('authors', ['A', 'C']).expect(204);

            expect((await findEbook(both.id)).authors).toEqual(['B']);
            expect((await findEbook(alias.id)).authors).toEqual([]);
            expect(await values('authors')).toEqual([
                { value: 'B', aliases: [], ebookCount: 1 },
            ]);
            expect(
                await prisma.fieldValueAlias.count({
                    where: { userId: owner.userId },
                }),
            ).toBe(0);
        });

        it('are no longer options of a select field, nor in files', async () => {
            const { key } = await createField({
                name: 'Level',
                type: 'select',
                options: ['Beginner', 'Expert'],
            });
            const uploaded = await upload(
                fb2(
                    'Uploaded',
                    '<custom-info info-type="Level">Beginner</custom-info>',
                ),
            );
            const all = await deleteValues(key, ['Beginner', 'Expert']).expect(
                400,
            );

            expect(all.body).toMatchObject({
                message: SELECT_NEEDS_OPTION_MESSAGE,
            });
            expect((await findEbook(uploaded.id)).customFields).toHaveLength(1);

            await deleteValues(key, ['Beginner']).expect(204);
            expect((await findEbook(uploaded.id)).customFields).toEqual([]);
            expect(await values(key)).toEqual([
                { value: 'Expert', aliases: [], ebookCount: 0 },
            ]);
            expect(await storedFile(uploaded.id)).not.toContain('Beginner');
        });

        it('are no longer among the languages', async () => {
            await setLanguages(['en', 'lv']);
            const ebook = await createEbook({ title: 'A', language: 'lv' });

            await deleteValues('language', ['lv']).expect(204);
            expect((await findEbook(ebook.id)).language).toBeNull();
            expect(await values('language')).toEqual([
                { value: 'en', aliases: [], ebookCount: 0 },
            ]);
        });

        it('may be of any type', async () => {
            const start = 'x'.repeat(150);
            const ebook = await createEbook({
                title: 'A',
                year: 2000,
                series: 'S',
                seriesNumber: 1.5,
                description: `${start} the rest`,
            });
            const kept = await createEbook({ title: 'B', year: 2001 });

            for (const key of [
                'year',
                'series',
                'seriesNumber',
                'description',
            ] as const) {
                const listed = (await values(key))[0]?.value ?? '';

                await deleteValues(key, [listed]).expect(204);
            }

            expect(await findEbook(ebook.id)).toMatchObject({
                year: null,
                series: null,
                seriesNumber: null,
                description: null,
            });
            expect((await findEbook(kept.id)).year).toBe(2001);
        });

        it('may be of any custom type', async () => {
            const texts = {
                number: '2.5',
                date: '2020-01-31',
                boolean: 'yes',
                list: 'a',
            } as const;

            for (const [type, text] of Object.entries(texts)) {
                const { key } = await createField({
                    name: type,
                    type: type as keyof typeof texts,
                });
                const { id } = await upload(
                    fb2(
                        'Book',
                        `<custom-info info-type="${type}">${text}</custom-info>`,
                    ),
                );
                const listed = await values(key);

                expect(listed).toHaveLength(1);
                await deleteValues(key, [listed[0]?.value ?? '']).expect(204);
                expect(await values(key)).toEqual([]);
                expect((await findEbook(id)).customFields).toEqual([]);
            }
        });

        it('are never titles, nor of another user', async () => {
            await createEbook({ title: 'Book', tags: ['a'] });
            await deleteValues('title', ['Book']).expect(400);
            await request(server)
                .post('/metadata-fields/tags/values/delete')
                .set('Authorization', `Bearer ${other.accessToken}`)
                .send({ values: ['a'] })
                .expect(204);
            expect(await values('tags')).toHaveLength(1);
        });
    });

    describe('aliases', () => {
        it('count and filter as the value, and stay in the e-books', async () => {
            const short = await createEbook({
                title: 'Short',
                authors: [SHORT_NAME],
            });

            await createEbook({ title: 'Full', authors: [FULL_NAME] });
            await createEbook({
                title: 'Twice',
                authors: [FULL_NAME, SHORT_NAME],
            });
            await createEbook({ title: 'Other', authors: ['Plato'] });
            await replaceAliases('authors', FULL_NAME, [SHORT_NAME]).expect(
                204,
            );

            expect(await values('authors')).toEqual([
                { value: 'Plato', aliases: [], ebookCount: 1 },
                { value: FULL_NAME, aliases: [SHORT_NAME], ebookCount: 3 },
            ]);

            for (const value of [FULL_NAME, SHORT_NAME.toLowerCase()]) {
                expect(
                    await titles({
                        field: 'authors',
                        operator: 'contains',
                        value,
                    }),
                ).toEqual(['Full', 'Short', 'Twice']);
            }

            expect((await findEbook(short.id)).authors).toEqual([SHORT_NAME]);

            await replaceAliases('authors', FULL_NAME, []).expect(204);
            expect(await values('authors')).toEqual([
                { value: 'Plato', aliases: [], ebookCount: 1 },
                { value: SHORT_NAME, aliases: [], ebookCount: 2 },
                { value: FULL_NAME, aliases: [], ebookCount: 2 },
            ]);
        });

        it('belong to one value each', async () => {
            await createEbook({ title: 'Book', authors: ['A', 'B', 'C'] });
            await replaceAliases('authors', 'A', ['a.']).expect(204);

            const taken = await replaceAliases('authors', 'B', ['A.']).expect(
                409,
            );
            const chained = await replaceAliases('authors', 'B', ['a']).expect(
                409,
            );

            expect(taken.body).toMatchObject({ message: ALIAS_TAKEN_MESSAGE });
            expect(chained.body).toMatchObject({
                message: ALIAS_HAS_ALIASES_MESSAGE,
            });
            await replaceAliases('authors', 'B', ['b']).expect(409);
            // Neither an alias nor an unknown name is a value.
            await replaceAliases('authors', 'a.', ['x']).expect(400);
            await replaceAliases('authors', 'D', ['x']).expect(400);
        });

        it('exist for select and list fields only', async () => {
            await setLanguages(['en']);
            await createEbook({ title: 'Book', language: 'en', year: 2000 });
            await replaceAliases('language', 'en', ['English']).expect(400);
            await replaceAliases('title', 'Book', ['Tome']).expect(400);
        });

        it('are allowed in a select field, from files too', async () => {
            const field = await createField({
                name: 'Level',
                type: 'select',
                options: ['Beginner', 'Expert'],
            });
            const { key } = field;

            await replaceAliases(key, 'Beginner', ['Novice']).expect(204);

            const uploaded = await upload(
                fb2(
                    'Uploaded',
                    '<custom-info info-type="level">Novice</custom-info>',
                ),
            );

            expect(uploaded.customFields).toMatchObject([
                { type: 'select', value: 'Novice' },
            ]);
            expect(await values(key)).toEqual([
                { value: 'Beginner', aliases: ['Novice'], ebookCount: 1 },
                { value: 'Expert', aliases: [], ebookCount: 0 },
            ]);
            expect(
                await titles({ field: key, operator: 'is', value: 'Beginner' }),
            ).toEqual(['Uploaded']);
            expect(
                await titles({
                    field: key,
                    operator: 'isNot',
                    value: 'Beginner',
                }),
            ).toEqual([]);

            const inUse = await replaceAliases(key, 'Beginner', []).expect(409);

            expect(inUse.body).toMatchObject({ message: ALIAS_IN_USE_MESSAGE });
            await updateField(key, { options: ['Expert'] }).expect(409);
            expect((await values(key))[0]?.aliases).toEqual(['Novice']);
        });

        it('go with their option, and with their field', async () => {
            const { key } = await createField({
                name: 'Level',
                type: 'select',
                options: ['Beginner', 'Expert'],
            });
            const count = (): Promise<number> =>
                prisma.fieldValueAlias.count({ where: { fieldKey: key } });

            await replaceAliases(key, 'Beginner', ['Novice']).expect(204);
            await replaceAliases(key, 'Expert', ['Master']).expect(204);
            await updateField(key, { options: ['Expert'] }).expect(200);
            expect(await count()).toBe(1);

            await asOwner(
                request(server).delete(`/metadata-fields/${key}`),
            ).expect(204);
            expect(await count()).toBe(0);
        });

        it('are the own ones of each user', async () => {
            await createEbook({ title: 'Book', authors: [FULL_NAME] });
            await replaceAliases('authors', FULL_NAME, [SHORT_NAME]).expect(
                204,
            );

            const response = await request(server)
                .get('/metadata-fields/authors/values')
                .set('Authorization', `Bearer ${other.accessToken}`)
                .expect(200);

            expect(response.body).toEqual({ items: [] });
        });
    });
});
