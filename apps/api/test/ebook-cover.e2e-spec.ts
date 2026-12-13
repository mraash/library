import { randomUUID } from 'node:crypto';
import { access, rm } from 'node:fs/promises';
import { join } from 'node:path';

import type { Ebook } from '@coorpus/rest-contract';
import { createCanvas } from '@napi-rs/canvas';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PDFDocument } from 'pdf-lib';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { AppModule } from '../src/app.module';
import { EbookCoverService } from '../src/features/ebook/ebook-cover.service';
import { writeZip } from '../src/features/metadata/file-metadata/zip';
import { PrismaService } from '../src/prisma/prisma.service';
import { createConfirmedUser, type LoggedIn, type Server } from './e2e-helpers';

/** A PNG signature followed by bytes no reader looks at. */
const PNG = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    Buffer.from('image body'),
]);

/** A JPEG signature followed by bytes no EPUB reader looks at. */
const JPEG = Buffer.concat([
    Buffer.from([0xff, 0xd8, 0xff]),
    Buffer.from('new cover'),
]);

/** A one-page A4 document. */
async function pdf(): Promise<Buffer> {
    const document = await PDFDocument.create();

    document.addPage([595, 842]);

    return Buffer.from(await document.save());
}

/** An EPUB 2 package; with a cover, its meta names a PNG in the manifest. */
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
    ${withCover ? '<meta name="cover" content="img"/>' : ''}
  </metadata>
  <manifest>
    ${withCover ? '<item id="img" href="cover.png" media-type="image/png"/>' : ''}
  </manifest>
</package>`),
        },
        ...(withCover ? [{ name: 'cover.png', data: PNG }] : []),
    ]);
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

describe('e-book covers (e2e)', () => {
    const ownerEmail = `ebook-cover-test-owner-${randomUUID()}@example.com`;
    const otherEmail = `ebook-cover-test-other-${randomUUID()}@example.com`;

    let app: INestApplication;
    let server: Server;
    let prisma: PrismaService;
    let owner: LoggedIn;
    let other: LoggedIn;

    async function upload(withCover: boolean): Promise<Ebook> {
        const response = await request(server)
            .post('/ebooks')
            .set('Authorization', `Bearer ${owner.accessToken}`)
            .attach('file', await epub(withCover), 'elements.epub')
            .expect(201);

        return response.body as Ebook;
    }

    async function uploadPdf(): Promise<Ebook> {
        const response = await request(server)
            .post('/ebooks')
            .set('Authorization', `Bearer ${owner.accessToken}`)
            .attach('file', await pdf(), 'elements.pdf')
            .expect(201);

        return response.body as Ebook;
    }

    function changeCover(
        ebookId: string,
        image: Buffer,
        placement: string,
        as: LoggedIn = owner,
    ): request.Test {
        return request(server)
            .put(`/ebooks/${ebookId}/cover`)
            .set('Authorization', `Bearer ${as.accessToken}`)
            .field('placement', placement)
            .attach('image', image, 'cover');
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

    async function coverKeyOf(ebookId: string): Promise<string | null> {
        const ebook = await prisma.ebook.findUniqueOrThrow({
            where: { id: ebookId },
            select: { coverStorageKey: true },
        });

        return ebook.coverStorageKey;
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

    it('reads the cover image from an uploaded file and serves it', async () => {
        const ebook = await upload(true);

        expect(ebook.hasCover).toBe(true);

        const response = await request(server)
            .get(`/ebooks/${ebook.id}/cover`)
            .set('Authorization', `Bearer ${owner.accessToken}`)
            .buffer(true)
            .parse(binary)
            .expect(200);

        expect(response.headers['content-type']).toBe('image/png');
        expect(response.body).toEqual(PNG);
    });

    it('hides the cover image from another user', async () => {
        const ebook = await upload(true);

        await request(server)
            .get(`/ebooks/${ebook.id}/cover`)
            .set('Authorization', `Bearer ${other.accessToken}`)
            .expect(404);
    });

    it('has no cover image when the file holds none', async () => {
        const ebook = await upload(false);

        expect(ebook.hasCover).toBe(false);

        await request(server)
            .get(`/ebooks/${ebook.id}/cover`)
            .set('Authorization', `Bearer ${owner.accessToken}`)
            .expect(404);
    });

    it('deletes the cover image with the e-book', async () => {
        const ebook = await upload(true);
        const coverKey = await coverKeyOf(ebook.id);

        await request(server)
            .delete(`/ebooks/${ebook.id}`)
            .set('Authorization', `Bearer ${owner.accessToken}`)
            .expect(204);

        expect(coverKey).not.toBeNull();
        await expect(
            access(join(process.cwd(), 'storage', coverKey ?? '')),
        ).rejects.toThrow();
    });

    it('reads the covers of e-books stored without one', async () => {
        const ebook = await upload(true);
        const before = await prisma.ebook.update({
            where: { id: ebook.id },
            data: { coverStorageKey: null },
        });

        await app.get(EbookCoverService).extractMissing();

        const after = await prisma.ebook.findUniqueOrThrow({
            where: { id: ebook.id },
        });

        expect(after.coverStorageKey).not.toBeNull();
        expect(after.updatedAt).toEqual(before.updatedAt);
    });

    it('writes a new cover image into an EPUB', async () => {
        const ebook = await upload(true);
        const oldCoverKey = await coverKeyOf(ebook.id);
        const response = await changeCover(ebook.id, JPEG, 'replace').expect(
            200,
        );
        const changed = response.body as Ebook;

        expect(changed.hasCover).toBe(true);
        expect(changed.coverPageAdded).toBe(false);
        expect(changed.fileSizeBytes).not.toBe(ebook.fileSizeBytes);

        const cover = await request(server)
            .get(`/ebooks/${ebook.id}/cover`)
            .set('Authorization', `Bearer ${owner.accessToken}`)
            .buffer(true)
            .parse(binary)
            .expect(200);

        expect(cover.headers['content-type']).toBe('image/jpeg');
        expect(cover.body).toEqual(JPEG);
        await expect(
            access(join(process.cwd(), 'storage', oldCoverKey ?? '')),
        ).rejects.toThrow();
    });

    it('takes only a JPEG or PNG image', async () => {
        const ebook = await upload(false);

        await changeCover(ebook.id, Buffer.from('GIF89a...'), 'replace').expect(
            400,
        );
        await changeCover(
            ebook.id,
            Buffer.from('not an image'),
            'replace',
        ).expect(400);
    });

    it('adds no cover page to an EPUB', async () => {
        const ebook = await upload(true);

        await changeCover(ebook.id, JPEG, 'add').expect(400);
    });

    it('adds a cover page to a PDF once, then replaces it', async () => {
        const ebook = await uploadPdf();
        const image = await createCanvas(300, 450).encode('png');

        const added = await changeCover(ebook.id, image, 'add').expect(200);

        expect((added.body as Ebook).coverPageAdded).toBe(true);
        expect((added.body as Ebook).hasCover).toBe(true);
        expect(await pageCountOf(ebook.id)).toBe(2);

        await changeCover(ebook.id, image, 'add').expect(400);

        const replaced = await changeCover(ebook.id, image, 'replace').expect(
            200,
        );

        expect((replaced.body as Ebook).coverPageAdded).toBe(true);
        expect(await pageCountOf(ebook.id)).toBe(2);
    });

    it('changes no cover of another user', async () => {
        const ebook = await upload(true);

        await changeCover(ebook.id, JPEG, 'replace', other).expect(404);
    });
});
