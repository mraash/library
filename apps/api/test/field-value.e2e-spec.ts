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
        value: string,
        newValue: string,
        aliases: readonly string[],
        merge = false,
    ): request.Test {
        return asOwner(
            request(server)
                .put(`/metadata-fields/${key}/values`)
                .send({ value, newValue, aliases, merge }),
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
        it('take a language of the list only', async () => {
            await setLanguages(['grc', 'la']);

            // One that is no language, and one that is not on the list.
            for (const language of ['qq', 'en']) {
                await asOwner(
                    request(server)
                        .post('/ebooks/empty')
                        .send({ title: 'Unknown', language }),
                ).expect(400);
            }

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

        it('change to a listed language in bulk only', async () => {
            await setLanguages(['la']);
            const { id } = await createEbook({ title: 'Aeneid' });
            const setLanguage = (value: string): request.Test =>
                asOwner(
                    request(server)
                        .patch('/ebooks')
                        .send({
                            ids: [id],
                            changes: [
                                { field: 'language', operation: 'set', value },
                            ],
                        }),
                );

            await setLanguage('en').expect(400);
            await setLanguage('la').expect(200);
            expect(await findEbook(id)).toMatchObject({ language: 'la' });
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
