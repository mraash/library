import { randomUUID } from 'node:crypto';
import { rm } from 'node:fs/promises';
import { join } from 'node:path';

import type { Ebook, MetadataFieldListResponse } from '@coorpus/rest-contract';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { AppModule } from '../src/app.module';
import { EpubMetadataHandler } from '../src/features/metadata/file-metadata/epub-metadata';
import {
    writeZip,
    ZipReader,
} from '../src/features/metadata/file-metadata/zip';
import { PrismaService } from '../src/prisma/prisma.service';
import { createConfirmedUser, type LoggedIn, type Server } from './e2e-helpers';

async function sampleEpub(): Promise<Buffer> {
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
    <dc:creator>Euclid</dc:creator>
    <dc:language>grc</dc:language>
    <dc:subject>geometry</dc:subject>
    <meta name="Shelf" content="A1"/>
  </metadata>
</package>`),
        },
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

describe('metadata inside files (e2e)', () => {
    const ownerEmail = `file-metadata-test-${randomUUID()}@example.com`;

    let app: INestApplication;
    let server: Server;
    let prisma: PrismaService;
    let owner: LoggedIn;
    let ebookId: string;

    beforeAll(async () => {
        const moduleRef = await Test.createTestingModule({
            imports: [AppModule],
        }).compile();

        app = moduleRef.createNestApplication();
        await app.init();
        server = app.getHttpServer() as Server;

        prisma = app.get(PrismaService);
        owner = await createConfirmedUser(server, prisma, ownerEmail);
    });

    afterAll(async () => {
        await prisma.user.deleteMany({ where: { email: ownerEmail } });
        await rm(join(process.cwd(), 'storage', owner.userId), {
            recursive: true,
            force: true,
        });
        await app.close();
    });

    it('takes the metadata from an uploaded file', async () => {
        const response = await request(server)
            .post('/ebooks')
            .set('Authorization', `Bearer ${owner.accessToken}`)
            .attach('file', await sampleEpub(), 'elements.epub')
            .expect(201);

        const ebook = response.body as Ebook;

        ebookId = ebook.id;

        expect(ebook).toMatchObject({
            title: 'Elements',
            authors: ['Euclid'],
            language: 'grc',
            tags: ['geometry'],
        });
        expect(ebook.customFields).toEqual([
            {
                fieldId: expect.any(String) as unknown,
                type: 'text',
                value: 'A1',
            },
        ]);
    });

    it('creates a custom field for a named value the file holds', async () => {
        const response = await request(server)
            .get('/metadata-fields')
            .set('Authorization', `Bearer ${owner.accessToken}`)
            .expect(200);

        expect(
            (response.body as MetadataFieldListResponse).items.find(
                (field) => field.name === 'Shelf',
            ),
        ).toMatchObject({ type: 'text', isCustom: true, ebookCount: 1 });
    });

    it('writes the current metadata into the downloaded file', async () => {
        await request(server)
            .patch(`/ebooks/${ebookId}`)
            .set('Authorization', `Bearer ${owner.accessToken}`)
            .send({ title: 'The Elements', year: -300, customFields: [] })
            .expect(200);

        const response = await request(server)
            .get(`/ebooks/${ebookId}/download`)
            .set('Authorization', `Bearer ${owner.accessToken}`)
            .buffer(true)
            .parse(binary)
            .expect(200);

        const read = await new EpubMetadataHandler().read(
            response.body as Buffer,
        );

        expect(read).toMatchObject({
            title: 'The Elements',
            authors: ['Euclid'],
            year: -300,
            custom: [{ name: 'Shelf', value: 'A1' }],
        });
    });

    it('writes the metadata into every file of a multi-file download', async () => {
        const second = await request(server)
            .post('/ebooks')
            .set('Authorization', `Bearer ${owner.accessToken}`)
            .attach('file', await sampleEpub(), 'second.epub')
            .expect(201);

        const response = await request(server)
            .post('/ebooks/download')
            .set('Authorization', `Bearer ${owner.accessToken}`)
            .send({ ids: [ebookId, (second.body as Ebook).id] })
            .buffer(true)
            .parse(binary)
            .expect(200);

        const zip = await ZipReader.open(response.body as Buffer);
        const first = await zip.read('elements.epub');

        expect([...zip.names].sort()).toEqual(['elements.epub', 'second.epub']);
        expect(
            first === null
                ? null
                : (await new EpubMetadataHandler().read(first)).title,
        ).toBe('The Elements');
    });
});
