import { randomUUID } from 'node:crypto';
import { access, rm } from 'node:fs/promises';
import { join } from 'node:path';

import {
    type AttachFileChoices,
    customFieldIdOf,
    type Ebook,
    ENCRYPTED_PDF_MESSAGE,
    type FileMetadataPreview,
    type MetadataField,
    type MetadataFieldListResponse,
    SIGNED_PDF_MESSAGE,
} from '@coorpus/rest-contract';
import { createCanvas } from '@napi-rs/canvas';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PDFDocument } from 'pdf-lib';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { AppModule } from '../src/app.module';
import { writeZip } from '../src/features/metadata/file-metadata/zip';
import { PrismaService } from '../src/prisma/prisma.service';
import { createConfirmedUser, type LoggedIn, type Server } from './e2e-helpers';
import { encryptedPdf, pdfWithSignatureField } from './pdf-samples';

/** A PNG signature followed by bytes no reader looks at. */
const FILE_COVER = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    Buffer.from('file cover'),
]);

/** A JPEG signature followed by bytes no EPUB reader looks at. */
const SAVED_COVER = Buffer.concat([
    Buffer.from([0xff, 0xd8, 0xff]),
    Buffer.from('saved cover'),
]);

const KEEP_ALL_SAVED: AttachFileChoices = {
    defaultFields: [],
    customFields: [],
    cover: 'saved',
    coverPlacement: 'add',
};

/**
 * An EPUB 2 package titled "Elements", in Latin, published in 2011 by "Pub",
 * with a "Course" field; with a cover, its meta names a PNG in the manifest.
 */
async function epub(withCover: boolean): Promise<Buffer> {
    return writeZip([
        { name: 'mimetype', data: Buffer.from('application/epub+zip') },
        {
            name: 'META-INF/container.xml',
            data: Buffer.from(
                '<container><rootfiles><rootfile full-path="content.opf"/></rootfiles></container>',
            ),
        },
        {
            name: 'content.opf',
            data: Buffer.from(`<?xml version="1.0" encoding="utf-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="2.0" unique-identifier="uid">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:identifier id="uid">urn:uuid:7</dc:identifier>
    <dc:title>Elements</dc:title>
    <dc:language>lat</dc:language>
    <dc:publisher>Pub</dc:publisher>
    <dc:date>2011</dc:date>
    <meta name="Course" content="MAT201"/>
    ${withCover ? '<meta name="cover" content="img"/>' : ''}
  </metadata>
  <manifest>
    ${withCover ? '<item id="img" href="cover.png" media-type="image/png"/>' : ''}
  </manifest>
</package>`),
        },
        ...(withCover ? [{ name: 'cover.png', data: FILE_COVER }] : []),
    ]);
}

/** A one-page A4 document. */
async function pdf(): Promise<Buffer> {
    const document = await PDFDocument.create();

    document.addPage([595, 842]);

    return Buffer.from(await document.save());
}

/** Collects a binary response body into a buffer. */
function binary(
    response: request.Response,
    callback: (error: Error | null, body: Buffer) => void,
): void {
    const chunks: Buffer[] = [];

    response.on('data', (chunk: Buffer) => chunks.push(chunk));
    response.on('end', () => {
        callback(null, Buffer.concat(chunks));
    });
}

describe('empty e-books (e2e)', () => {
    const ownerEmail = `empty-ebook-test-owner-${randomUUID()}@example.com`;
    const otherEmail = `empty-ebook-test-other-${randomUUID()}@example.com`;

    let app: INestApplication;
    let server: Server;
    let prisma: PrismaService;
    let owner: LoggedIn;
    let other: LoggedIn;

    async function createEmpty(body: object): Promise<Ebook> {
        const response = await request(server)
            .post('/ebooks/empty')
            .set('Authorization', `Bearer ${owner.accessToken}`)
            .send(body)
            .expect(201);

        return response.body as Ebook;
    }

    function giveCover(
        ebookId: string,
        image: Buffer,
        placement: string,
    ): request.Test {
        return request(server)
            .put(`/ebooks/${ebookId}/cover`)
            .set('Authorization', `Bearer ${owner.accessToken}`)
            .field('placement', placement)
            .attach('image', image, 'cover');
    }

    function preview(
        ebookId: string,
        file: Buffer,
        filename: string,
        as: LoggedIn = owner,
    ): request.Test {
        return request(server)
            .post(`/ebooks/${ebookId}/file/preview`)
            .set('Authorization', `Bearer ${as.accessToken}`)
            .attach('file', file, filename);
    }

    function attach(
        ebookId: string,
        file: Buffer,
        filename: string,
        choices: AttachFileChoices,
        as: LoggedIn = owner,
    ): request.Test {
        return request(server)
            .put(`/ebooks/${ebookId}/file`)
            .set('Authorization', `Bearer ${as.accessToken}`)
            .field('choices', JSON.stringify(choices))
            .attach('file', file, filename);
    }

    async function coverOf(ebookId: string): Promise<Buffer> {
        const response = await request(server)
            .get(`/ebooks/${ebookId}/cover`)
            .set('Authorization', `Bearer ${owner.accessToken}`)
            .buffer(true)
            .parse(binary)
            .expect(200);

        return response.body as Buffer;
    }

    async function coverKeyOf(ebookId: string): Promise<string | null> {
        const ebook = await prisma.ebook.findUniqueOrThrow({
            where: { id: ebookId },
            select: { coverStorageKey: true },
        });

        return ebook.coverStorageKey;
    }

    async function pageCountOf(ebookId: string): Promise<number> {
        const response = await request(server)
            .get(`/ebooks/${ebookId}/download`)
            .set('Authorization', `Bearer ${owner.accessToken}`)
            .buffer(true)
            .parse(binary)
            .expect(200);

        return (await PDFDocument.load(response.body as Buffer)).getPageCount();
    }

    async function courseFieldId(): Promise<string> {
        const response = await request(server)
            .post('/metadata-fields')
            .set('Authorization', `Bearer ${owner.accessToken}`)
            .send({ name: 'Course', type: 'text' })
            .expect(201);

        const id = customFieldIdOf((response.body as MetadataField).key);

        if (id === null) {
            throw new Error('A created field must be a custom one');
        }

        return id;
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

    it('creates an e-book with metadata and no file', async () => {
        const ebook = await createEmpty({
            title: 'Thinking, Fast and Slow',
            authors: ['Daniel Kahneman'],
            year: 2011,
        });
        const { defaultStatusId } = await prisma.user.findUniqueOrThrow({
            where: { id: owner.userId },
            select: { defaultStatusId: true },
        });

        expect(ebook.title).toBe('Thinking, Fast and Slow');
        expect(ebook.slug).toBe('thinking-fast-and-slow');
        expect(ebook.authors).toEqual(['Daniel Kahneman']);
        expect(ebook.year).toBe(2011);
        expect(ebook.statusId).toBe(defaultStatusId);
        expect(ebook.format).toBeNull();
        expect(ebook.filename).toBeNull();
        expect(ebook.fileSizeBytes).toBeNull();
        expect(ebook.hasCover).toBe(false);

        await request(server)
            .get(`/ebooks/${ebook.id}/download`)
            .set('Authorization', `Bearer ${owner.accessToken}`)
            .expect(404);
    });

    it('creates an empty e-book with no status when asked', async () => {
        const ebook = await createEmpty({ title: 'Unsorted', statusId: null });

        expect(ebook.statusId).toBeNull();
    });

    it('requires a title and ignores a file name', async () => {
        await request(server)
            .post('/ebooks/empty')
            .set('Authorization', `Bearer ${owner.accessToken}`)
            .send({ authors: ['Nobody'] })
            .expect(400);

        const ebook = await createEmpty({
            title: 'Named',
            filename: 'named.pdf',
        });

        expect(ebook.filename).toBeNull();
    });

    it('refuses a category of another user', async () => {
        const response = await request(server)
            .post('/categories')
            .set('Authorization', `Bearer ${other.accessToken}`)
            .send({ name: `Other ${randomUUID()}`, parentId: null })
            .expect(201);

        await request(server)
            .post('/ebooks/empty')
            .set('Authorization', `Bearer ${owner.accessToken}`)
            .send({
                title: 'Misfiled',
                categoryId: (response.body as { id: string }).id,
            })
            .expect(404);
    });

    it('keeps a cover image given to an empty e-book', async () => {
        const ebook = await createEmpty({ title: 'Covered' });
        const response = await giveCover(
            ebook.id,
            SAVED_COVER,
            'replace',
        ).expect(200);

        expect((response.body as Ebook).hasCover).toBe(true);
        expect((response.body as Ebook).format).toBeNull();
        expect(await coverOf(ebook.id)).toEqual(SAVED_COVER);

        await giveCover(ebook.id, SAVED_COVER, 'add').expect(400);
        await giveCover(ebook.id, Buffer.from('GIF89a...'), 'replace').expect(
            400,
        );
    });

    it('previews what a file holds without storing it', async () => {
        const ebook = await createEmpty({ title: 'Previewed' });
        const response = await preview(
            ebook.id,
            await epub(true),
            'elements.epub',
        ).expect(200);
        const filePreview = response.body as FileMetadataPreview;

        expect(filePreview.format).toBe('epub');
        expect(filePreview.title).toBe('Elements');
        expect(filePreview.publisher).toEqual(['Pub']);
        expect(filePreview.year).toBe(2011);
        expect(filePreview.customFields).toEqual([
            { name: 'Course', value: 'MAT201' },
        ]);
        expect(filePreview.cover).toBe(
            `data:image/png;base64,${FILE_COVER.toString('base64')}`,
        );

        const after = await prisma.ebook.findUniqueOrThrow({
            where: { id: ebook.id },
        });

        expect(after.storageKey).toBeNull();
        expect(after.updatedAt).toEqual(new Date(ebook.updatedAt));

        const fields = await request(server)
            .get('/metadata-fields')
            .set('Authorization', `Bearer ${owner.accessToken}`)
            .expect(200);

        expect(
            (fields.body as MetadataFieldListResponse).items.map(
                (field) => field.name,
            ),
        ).not.toContain('Course');
    });

    it('takes the chosen fields from the file and keeps the rest', async () => {
        const ebook = await createEmpty({
            title: 'Saved title',
            year: 2000,
            authors: ['Saved Author'],
        });
        const response = await attach(
            ebook.id,
            await epub(false),
            'elements.epub',
            { ...KEEP_ALL_SAVED, defaultFields: ['publisher', 'authors'] },
        ).expect(200);
        const attached = response.body as Ebook;

        expect(attached.title).toBe('Saved title');
        expect(attached.slug).toBe(ebook.slug);
        expect(attached.year).toBe(2000);
        expect(attached.publisher).toEqual(['Pub']);
        // The file has no authors, so the saved ones stay.
        expect(attached.authors).toEqual(['Saved Author']);
        expect(attached.format).toBe('epub');
        expect(attached.filename).toBe('elements.epub');
        expect(attached.fileSizeBytes).toBeGreaterThan(0);
        expect(attached.customFields).toEqual([]);
    });

    it('adds the language of the file to those of the user when chosen', async () => {
        const languages = async (): Promise<readonly string[]> =>
            (
                await prisma.user.findUniqueOrThrow({
                    where: { id: owner.userId },
                })
            ).languages;
        const kept = await createEmpty({ title: 'Without a language' });

        await attach(
            kept.id,
            await epub(false),
            'elements.epub',
            KEEP_ALL_SAVED,
        ).expect(200);
        expect(await languages()).toEqual([]);

        const taken = await createEmpty({ title: 'With a language' });
        const response = await attach(
            taken.id,
            await epub(false),
            'elements.epub',
            { ...KEEP_ALL_SAVED, defaultFields: ['language'] },
        ).expect(200);

        expect((response.body as Ebook).language).toBe('la');
        expect(await languages()).toEqual(['la']);
    });

    it('moves the slug with a title taken from the file', async () => {
        const ebook = await createEmpty({ title: 'Placeholder' });
        const response = await attach(
            ebook.id,
            await epub(false),
            'elements.epub',
            { ...KEEP_ALL_SAVED, defaultFields: ['title', 'year'] },
        ).expect(200);
        const attached = response.body as Ebook;

        expect(attached.title).toBe('Elements');
        expect(attached.slug).toMatch(/^elements(-\d+)?$/);
        expect(attached.year).toBe(2011);
    });

    it('takes a chosen custom field from the file and keeps the others', async () => {
        const fieldId = await courseFieldId();
        const saved = await createEmpty({
            title: 'Saved course',
            customFields: [{ fieldId, type: 'text', value: 'PHY101' }],
        });
        const kept = await attach(
            saved.id,
            await epub(false),
            'elements.epub',
            KEEP_ALL_SAVED,
        ).expect(200);

        expect((kept.body as Ebook).customFields).toEqual([
            { fieldId, type: 'text', value: 'PHY101' },
        ]);

        const fromFile = await createEmpty({
            title: 'File course',
            customFields: [{ fieldId, type: 'text', value: 'PHY101' }],
        });
        const taken = await attach(
            fromFile.id,
            await epub(false),
            'elements.epub',
            { ...KEEP_ALL_SAVED, customFields: ['course'] },
        ).expect(200);

        expect((taken.body as Ebook).customFields).toEqual([
            { fieldId, type: 'text', value: 'MAT201' },
        ]);
    });

    it('keeps the cover of the file when chosen', async () => {
        const ebook = await createEmpty({ title: 'File cover' });

        await giveCover(ebook.id, SAVED_COVER, 'replace').expect(200);

        const savedKey = await coverKeyOf(ebook.id);

        await attach(ebook.id, await epub(true), 'elements.epub', {
            ...KEEP_ALL_SAVED,
            cover: 'file',
        }).expect(200);

        expect(await coverOf(ebook.id)).toEqual(FILE_COVER);
        await expect(
            access(join(process.cwd(), 'storage', savedKey ?? '')),
        ).rejects.toThrow();
    });

    it('writes the saved cover into the file when chosen', async () => {
        const ebook = await createEmpty({ title: 'Saved cover' });

        await giveCover(ebook.id, SAVED_COVER, 'replace').expect(200);
        await attach(ebook.id, await epub(true), 'elements.epub', {
            ...KEEP_ALL_SAVED,
            cover: 'saved',
        }).expect(200);

        expect(await coverOf(ebook.id)).toEqual(SAVED_COVER);
    });

    it('writes the saved cover into a file that has none', async () => {
        const ebook = await createEmpty({ title: 'Only saved cover' });

        await giveCover(ebook.id, SAVED_COVER, 'replace').expect(200);
        await attach(ebook.id, await epub(false), 'elements.epub', {
            ...KEEP_ALL_SAVED,
            cover: 'file',
        }).expect(200);

        expect(await coverOf(ebook.id)).toEqual(SAVED_COVER);
    });

    it('takes the cover of the file when there is no saved one', async () => {
        const ebook = await createEmpty({ title: 'Only file cover' });
        const response = await attach(
            ebook.id,
            await epub(true),
            'elements.epub',
            KEEP_ALL_SAVED,
        ).expect(200);

        expect((response.body as Ebook).hasCover).toBe(true);
        expect(await coverOf(ebook.id)).toEqual(FILE_COVER);
    });

    it('refuses an encrypted or signed PDF, which leaves the e-book empty', async () => {
        const ebook = await createEmpty({ title: 'Protected' });

        for (const [file, message] of [
            [await encryptedPdf(), ENCRYPTED_PDF_MESSAGE],
            [await pdfWithSignatureField(true), SIGNED_PDF_MESSAGE],
        ] as const) {
            const previewed = await preview(ebook.id, file, 'p.pdf').expect(
                422,
            );
            const attached = await attach(
                ebook.id,
                file,
                'p.pdf',
                KEEP_ALL_SAVED,
            ).expect(422);

            expect((previewed.body as { message: string }).message).toBe(
                message,
            );
            expect((attached.body as { message: string }).message).toBe(
                message,
            );
        }

        const stored = await prisma.ebook.findUniqueOrThrow({
            where: { id: ebook.id },
        });

        expect(stored.storageKey).toBeNull();
    });

    it('adds the saved cover to a PDF as a page or replaces the first', async () => {
        const image = await createCanvas(300, 450).encode('png');
        const added = await createEmpty({ title: 'Added page' });

        await giveCover(added.id, image, 'replace').expect(200);

        const addedResponse = await attach(added.id, await pdf(), 'a.pdf', {
            ...KEEP_ALL_SAVED,
            coverPlacement: 'add',
        }).expect(200);

        expect((addedResponse.body as Ebook).coverPageAdded).toBe(true);
        expect(await pageCountOf(added.id)).toBe(2);

        const replaced = await createEmpty({ title: 'Replaced page' });

        await giveCover(replaced.id, image, 'replace').expect(200);

        const replacedResponse = await attach(
            replaced.id,
            await pdf(),
            'b.pdf',
            { ...KEEP_ALL_SAVED, coverPlacement: 'replace' },
        ).expect(200);

        expect((replacedResponse.body as Ebook).coverPageAdded).toBe(false);
        expect(await pageCountOf(replaced.id)).toBe(1);
    });

    it('attaches no file to an e-book that has one', async () => {
        const ebook = await createEmpty({ title: 'Twice' });

        await attach(
            ebook.id,
            await epub(false),
            'elements.epub',
            KEEP_ALL_SAVED,
        ).expect(200);
        await preview(ebook.id, await epub(false), 'elements.epub').expect(409);
        await attach(
            ebook.id,
            await epub(false),
            'elements.epub',
            KEEP_ALL_SAVED,
        ).expect(409);
    });

    it('refuses an unsupported file and malformed choices', async () => {
        const ebook = await createEmpty({ title: 'Picky' });

        await preview(ebook.id, Buffer.from('text'), 'notes.txt').expect(400);
        await attach(
            ebook.id,
            Buffer.from('text'),
            'notes.txt',
            KEEP_ALL_SAVED,
        ).expect(400);
        await request(server)
            .put(`/ebooks/${ebook.id}/file`)
            .set('Authorization', `Bearer ${owner.accessToken}`)
            .field('choices', '{not json')
            .attach('file', await epub(false), 'elements.epub')
            .expect(400);
    });

    it('attaches no file to an e-book of another user', async () => {
        const ebook = await createEmpty({ title: 'Private' });

        await preview(
            ebook.id,
            await epub(false),
            'elements.epub',
            other,
        ).expect(404);
        await attach(
            ebook.id,
            await epub(false),
            'elements.epub',
            KEEP_ALL_SAVED,
            other,
        ).expect(404);
    });
});
