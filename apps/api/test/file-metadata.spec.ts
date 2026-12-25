import { EbookFormat } from '@coorpus/prisma-client';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { degrees, PDFDict, PDFDocument, PDFHexString, PDFName } from 'pdf-lib';
import { describe, expect, it } from 'vitest';

import { EpubMetadataHandler } from '../src/features/metadata/file-metadata/epub-metadata';
import { Fb2MetadataHandler } from '../src/features/metadata/file-metadata/fb2-metadata';
import {
    EMPTY_FILE_METADATA,
    type FileMetadata,
} from '../src/features/metadata/file-metadata/file-metadata';
import { FileMetadataService } from '../src/features/metadata/file-metadata/file-metadata.service';
import { PdfMetadataHandler } from '../src/features/metadata/file-metadata/pdf-metadata';
import {
    writeZip,
    type ZipEntry,
    ZipReader,
} from '../src/features/metadata/file-metadata/zip';

const JPEG_MAGIC = Buffer.from([0xff, 0xd8, 0xff]);

/** A real image of this size, for formats that decode what they embed. */
function realImage(
    width: number,
    height: number,
    type: 'png' | 'jpeg',
): Promise<Buffer> {
    const canvas = createCanvas(width, height);

    return type === 'png' ? canvas.encode('png') : canvas.encode('jpeg');
}

/** A PNG signature followed by bytes no reader looks at. */
const PNG = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    Buffer.from('image body'),
]);

const EDITED: FileMetadata = {
    title: 'Consolation of Philosophy',
    authors: ['Anicius Manlius Severinus Boethius', 'Victor Watts'],
    language: 'en',
    publisher: 'Penguin',
    year: 1999,
    isbn: '9780140447804',
    series: 'Penguin Classics',
    seriesNumber: 12,
    description: 'First paragraph & more.\n\nSecond paragraph.',
    tags: ['philosophy', 'latin'],
    custom: [
        { name: 'Edition', value: 'Revised' },
        { name: 'Shelf', value: null },
    ],
};

describe('EPUB metadata', () => {
    const handler = new EpubMetadataHandler();

    async function epub(
        metadata: string,
        manifestItems = '',
        entries: readonly ZipEntry[] = [],
    ): Promise<Buffer> {
        return writeZip([
            { name: 'mimetype', data: Buffer.from('application/epub+zip') },
            {
                name: 'META-INF/container.xml',
                data: Buffer.from(`<?xml version="1.0"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>`),
            },
            {
                name: 'OEBPS/content.opf',
                data: Buffer.from(`<?xml version="1.0" encoding="utf-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="uid">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:opf="http://www.idpf.org/2007/opf">
${metadata}
  </metadata>
  <manifest><item id="c1" href="c1.xhtml" media-type="application/xhtml+xml"/>${manifestItems}</manifest>
  <spine><itemref idref="c1"/></spine>
</package>`),
            },
            { name: 'OEBPS/c1.xhtml', data: Buffer.from('<html/>') },
            ...entries,
        ]);
    }

    const SOURCE = `    <dc:identifier id="uid">urn:uuid:0b5c1a4e-6f8e-4c43-9d55-1d2f0a4c6b11</dc:identifier>
    <dc:identifier opf:scheme="ISBN">978-0-14-044780-4</dc:identifier>
    <dc:title id="t1">De consolatione</dc:title>
    <meta refines="#t1" property="title-type">main</meta>
    <dc:creator id="c1">Boethius</dc:creator>
    <meta refines="#c1" property="role" scheme="marc:relators">aut</meta>
    <dc:creator id="c2">Some Editor</dc:creator>
    <meta refines="#c2" property="role" scheme="marc:relators">edt</meta>
    <dc:language>lat</dc:language>
    <dc:date>0524-01-01</dc:date>
    <dc:description>&lt;p&gt;Written in prison.&lt;/p&gt;</dc:description>
    <dc:subject>Philosophy</dc:subject>
    <dc:subject>philosophy</dc:subject>
    <meta name="calibre:series" content="Classics"/>
    <meta name="calibre:series_index" content="3"/>
    <meta name="cover" content="cover-image"/>
    <meta name="Shelf" content="B2"/>
    <meta property="dcterms:modified">2020-01-01T00:00:00Z</meta>`;

    it('reads Dublin Core, Calibre series and named metas', async () => {
        expect(await handler.read(await epub(SOURCE))).toEqual({
            title: 'De consolatione',
            authors: ['Boethius'],
            language: 'la',
            publisher: null,
            year: 524,
            isbn: '9780140447804',
            series: 'Classics',
            seriesNumber: 3,
            description: 'Written in prison.',
            tags: ['Philosophy'],
            custom: [{ name: 'Shelf', value: 'B2' }],
        });
    });

    it('reads an EPUB 3 collection as the series', async () => {
        const read = await handler.read(
            await epub(`    <dc:title>T</dc:title>
    <meta property="belongs-to-collection" id="s">Dune</meta>
    <meta refines="#s" property="collection-type">series</meta>
    <meta refines="#s" property="group-position">2</meta>`),
        );

        expect(read).toMatchObject({ series: 'Dune', seriesNumber: 2 });
    });

    it('writes metadata back and reads the same values', async () => {
        const written = await handler.write(await epub(SOURCE), EDITED);

        expect(await handler.read(written)).toEqual({
            ...EDITED,
            custom: [{ name: 'Edition', value: 'Revised' }],
        });
    });

    it('keeps what it does not manage', async () => {
        const written = await handler.write(await epub(SOURCE), EDITED);
        const zip = await ZipReader.open(written);
        const opf =
            (await zip.read('OEBPS/content.opf'))?.toString('utf8') ?? '';

        expect(zip.names[0]).toBe('mimetype');
        expect(zip.names).toContain('OEBPS/c1.xhtml');
        expect(opf).toContain('urn:uuid:0b5c1a4e-6f8e-4c43-9d55-1d2f0a4c6b11');
        expect(opf).toContain('<dc:creator id="c2">Some Editor</dc:creator>');
        expect(opf).toContain('property="dcterms:modified"');
        expect(opf).toContain('name="cover"');
        expect(opf).not.toContain('refines="#c1"');
        expect(opf).not.toContain('name="Shelf"');
        expect(opf).toContain('<manifest>');
    });

    it('keeps the file language when the application has none', async () => {
        const written = await handler.write(await epub(SOURCE), {
            ...EDITED,
            language: null,
        });

        expect((await handler.read(written)).language).toBe('la');
    });

    it('reads the cover image an EPUB 3 manifest marks', async () => {
        const file = await epub(
            '    <dc:title>T</dc:title>',
            '<item id="img" href="images/cover%20art.png" properties="cover-image" media-type="image/png"/>',
            [{ name: 'OEBPS/images/cover art.png', data: PNG }],
        );

        expect(await handler.readCover(file)).toEqual(PNG);
    });

    it('reads the cover image an EPUB 2 meta names', async () => {
        const file = await epub(
            SOURCE,
            '<item id="cover-image" href="cover.png" media-type="image/png"/>',
            [{ name: 'OEBPS/cover.png', data: PNG }],
        );

        expect(await handler.readCover(file)).toEqual(PNG);
    });

    it('reads the cover image an EPUB 2 meta names by path', async () => {
        const file = await epub(
            '    <meta name="cover" content="cover.png"/>',
            '<item id="img" href="cover.png" media-type="image/png"/>',
            [{ name: 'OEBPS/cover.png', data: PNG }],
        );

        expect(await handler.readCover(file)).toEqual(PNG);
    });

    it('reads no cover image when the cover names no item', async () => {
        expect(await handler.readCover(await epub(SOURCE))).toBeNull();
    });

    const NEW_COVER = {
        data: Buffer.concat([JPEG_MAGIC, Buffer.from('new cover')]),
        type: { mediaType: 'image/jpeg', extension: '.jpg' },
    };

    it('replaces the cover image in place', async () => {
        const file = await epub(
            SOURCE,
            '<item id="cover-image" href="cover.png" media-type="image/png"/>',
            [{ name: 'OEBPS/cover.png', data: PNG }],
        );
        const written = await handler.writeCover(file, NEW_COVER, 'replace');
        const zip = await ZipReader.open(written);
        const opf = (await zip.read('OEBPS/content.opf'))?.toString() ?? '';

        expect(await zip.read('OEBPS/cover.png')).toEqual(NEW_COVER.data);
        expect(opf).toContain(
            '<item id="cover-image" href="cover.png" media-type="image/jpeg"',
        );
        expect(zip.names[0]).toBe('mimetype');
        expect(await zip.read('OEBPS/c1.xhtml')).toEqual(
            Buffer.from('<html/>'),
        );
        expect(await handler.read(written)).toEqual(await handler.read(file));
    });

    it('adds a cover image to a package without one', async () => {
        const file = await epub(
            '    <dc:title>T</dc:title>',
            '<item id="cover-image" href="cover-image.jpg" media-type="application/xhtml+xml"/>',
            [{ name: 'OEBPS/cover-image.jpg', data: Buffer.from('taken') }],
        );
        const written = await handler.writeCover(file, NEW_COVER, 'replace');
        const zip = await ZipReader.open(written);
        const opf = (await zip.read('OEBPS/content.opf'))?.toString() ?? '';

        expect(await handler.readCover(written)).toEqual(NEW_COVER.data);
        expect(await zip.read('OEBPS/cover-image.jpg')).toEqual(
            Buffer.from('taken'),
        );
        expect(opf).toContain(
            '<item id="cover-image-2" href="cover-image-2.jpg" media-type="image/jpeg" properties="cover-image"',
        );
        expect(opf).toContain('<meta name="cover" content="cover-image-2"');
    });

    it('keeps a written cover when metadata is written', async () => {
        const withCover = await handler.writeCover(
            await epub(SOURCE),
            NEW_COVER,
            'replace',
        );

        expect(
            await handler.readCover(await handler.write(withCover, EDITED)),
        ).toEqual(NEW_COVER.data);
    });

    it('keeps the cover when a custom field is named like its meta', async () => {
        const file = await epub(
            '    <meta name="cover" content="cover.png"/>',
            '<item id="img" href="cover.png" media-type="image/png"/>',
            [{ name: 'OEBPS/cover.png', data: PNG }],
        );
        const written = await handler.write(file, {
            ...EDITED,
            custom: [{ name: 'cover', value: null }],
        });

        expect(await handler.readCover(written)).toEqual(PNG);
    });

    it('adds no cover page to an EPUB', async () => {
        await expect(
            handler.writeCover(await epub(SOURCE), NEW_COVER, 'add'),
        ).rejects.toThrow();
    });
});

describe('FB2 metadata', () => {
    const handler = new Fb2MetadataHandler();

    const SOURCE = `<?xml version="1.0" encoding="windows-1251"?>
<FictionBook xmlns="http://www.gribuser.ru/xml/fictionbook/2.0" xmlns:l="http://www.w3.org/1999/xlink">
  <description>
    <title-info>
      <genre>sci_philosophy</genre>
      <author><first-name>Аниций</first-name><last-name>Боэций</last-name></author>
      <book-title>Утешение философией</book-title>
      <annotation><p>Первый.</p><p>Второй.</p></annotation>
      <keywords>философия, латынь</keywords>
      <date value="0524-01-01">524</date>
      <lang>ru</lang>
      <sequence name="Памятники" number="7"/>
    </title-info>
    <document-info><author><nickname>scan</nickname></author><id>doc-1</id><version>1.0</version></document-info>
    <publish-info><publisher>Наука</publisher><year>1990</year><isbn>5-02-012639-0</isbn></publish-info>
    <custom-info info-type="Shelf">B2</custom-info>
  </description>
  <body><section><p>Текст.</p></section></body>
</FictionBook>`;

    it('reads a document in its declared encoding', async () => {
        expect(await handler.read(windows1251(SOURCE))).toEqual({
            title: 'Утешение философией',
            authors: ['Аниций Боэций'],
            language: 'ru',
            publisher: 'Наука',
            year: 1990,
            isbn: '5020126390',
            series: 'Памятники',
            seriesNumber: 7,
            description: 'Первый.\n\nВторой.',
            tags: ['философия', 'латынь'],
            custom: [{ name: 'Shelf', value: 'B2' }],
        });
    });

    it('reads the cover image from the binary the cover page links to', async () => {
        const file = Buffer.from(`<?xml version="1.0" encoding="utf-8"?>
<FictionBook xmlns="http://www.gribuser.ru/xml/fictionbook/2.0" xmlns:l="http://www.w3.org/1999/xlink">
  <description>
    <title-info>
      <book-title>T</book-title>
      <coverpage><image l:href="#cover.png"/></coverpage>
    </title-info>
  </description>
  <body><section><p>Text.</p></section></body>
  <binary id="other.png" content-type="image/png">AAAA</binary>
  <binary content-type="image/png" id="cover.png">
${PNG.toString('base64')}
  </binary>
</FictionBook>`);

        expect(await handler.readCover(file)).toEqual(PNG);
    });

    it('reads no cover image from a document without a cover page', async () => {
        expect(await handler.readCover(windows1251(SOURCE))).toBeNull();
    });

    const NEW_COVER = {
        data: Buffer.concat([JPEG_MAGIC, Buffer.from('new cover')]),
        type: { mediaType: 'image/jpeg', extension: '.jpg' },
    };

    it('replaces the binary the cover page links to', async () => {
        const file = Buffer.from(`<?xml version="1.0" encoding="utf-8"?>
<FictionBook xmlns="http://www.gribuser.ru/xml/fictionbook/2.0" xmlns:l="http://www.w3.org/1999/xlink">
  <description>
    <title-info>
      <book-title>T</book-title>
      <coverpage><image l:href="#cover.png"/></coverpage>
    </title-info>
  </description>
  <body><section><p>Text.</p></section></body>
  <binary id="cover.png" content-type="image/png">${PNG.toString('base64')}</binary>
  <binary id="other.png" content-type="image/png">AAAA</binary>
</FictionBook>`);
        const written = await handler.writeCover(file, NEW_COVER, 'replace');
        const source = written.toString('utf8');

        expect(await handler.readCover(written)).toEqual(NEW_COVER.data);
        expect(source).toContain(
            '<binary id="cover.png" content-type="image/jpeg">',
        );
        expect(source).toContain(
            '<binary id="other.png" content-type="image/png">AAAA</binary>',
        );
        expect(source.match(/<binary/g)).toHaveLength(2);
    });

    it('adds a cover page and its binary to a document without one', async () => {
        const written = await handler.writeCover(
            windows1251(SOURCE),
            NEW_COVER,
            'replace',
        );
        const source = written.toString('utf8');

        expect(await handler.readCover(written)).toEqual(NEW_COVER.data);
        expect(source).toContain(
            '<coverpage><image l:href="#cover"/></coverpage>',
        );
        expect(source.indexOf('<coverpage>')).toBeGreaterThan(
            source.indexOf('<date '),
        );
        expect(source.indexOf('<coverpage>')).toBeLessThan(
            source.indexOf('<lang>'),
        );
        expect(source).toMatch(
            /<binary id="cover" content-type="image\/jpeg">[^<]+<\/binary>\n<\/FictionBook>$/,
        );
        expect(await handler.read(written)).toEqual(
            await handler.read(windows1251(SOURCE)),
        );
    });

    it('declares XLink for a cover page when the root does not', async () => {
        const written = await handler.writeCover(
            windows1251(
                SOURCE.replace(' xmlns:l="http://www.w3.org/1999/xlink"', ''),
            ),
            NEW_COVER,
            'replace',
        );

        expect(written.toString('utf8')).toContain(
            '<image xmlns:l="http://www.w3.org/1999/xlink" l:href="#cover"/>',
        );
        expect(await handler.readCover(written)).toEqual(NEW_COVER.data);
    });

    it('keeps a written cover when metadata is written', async () => {
        const withCover = await handler.writeCover(
            windows1251(SOURCE),
            NEW_COVER,
            'replace',
        );

        expect(
            await handler.readCover(await handler.write(withCover, EDITED)),
        ).toEqual(NEW_COVER.data);
    });

    it('adds no cover page to an FB2', async () => {
        await expect(
            handler.writeCover(windows1251(SOURCE), NEW_COVER, 'add'),
        ).rejects.toThrow();
    });

    it('writes metadata back as UTF-8 and reads the same values', async () => {
        const written = await handler.write(windows1251(SOURCE), EDITED);
        const source = written.toString('utf8');

        expect(source).toMatch(/^<\?xml version="1.0" encoding="utf-8"\?>/);
        expect(source).toContain('<genre>sci_philosophy</genre>');
        expect(source).toContain('<id>doc-1</id>');
        expect(source).toContain(
            '<body><section><p>Текст.</p></section></body>',
        );
        expect(source.indexOf('<book-title>')).toBeLessThan(
            source.indexOf('<lang>'),
        );
        expect(await handler.read(written)).toEqual({
            ...EDITED,
            custom: [{ name: 'Edition', value: 'Revised' }],
        });
    });
});

describe('PDF metadata', () => {
    const handler = new PdfMetadataHandler();

    async function pdf(): Promise<Buffer> {
        const document = await PDFDocument.create();

        document.addPage();
        document.setTitle('De consolatione');
        document.setAuthor('Boethius; Watts');
        document.setSubject('Written in prison.');
        document.setKeywords(['philosophy', 'latin']);
        document.setLanguage('la');

        document.context
            .lookup(document.context.trailerInfo.Info, PDFDict)
            .set(PDFName.of('Shelf'), PDFHexString.fromText('B2'));

        return Buffer.from(await document.save());
    }

    it('reads the information dictionary and the language', async () => {
        expect(await handler.read(await pdf())).toEqual({
            ...EMPTY_FILE_METADATA,
            title: 'De consolatione',
            authors: ['Boethius', 'Watts'],
            language: 'la',
            description: 'Written in prison.',
            tags: ['philosophy', 'latin'],
            custom: [{ name: 'Shelf', value: 'B2' }],
        });
    });

    it('writes what a PDF can hold and reads it back', async () => {
        const written = await handler.write(await pdf(), EDITED);

        expect(await handler.read(written)).toEqual({
            ...EMPTY_FILE_METADATA,
            title: EDITED.title,
            authors: EDITED.authors,
            language: EDITED.language,
            description: EDITED.description,
            tags: EDITED.tags,
            custom: [{ name: 'Edition', value: 'Revised' }],
        });
    });

    /** A document whose pages have these sizes, in points. */
    async function pages(
        ...sizes: readonly (readonly [number, number])[]
    ): Promise<PDFDocument> {
        const document = await PDFDocument.create();

        for (const [width, height] of sizes) {
            document.addPage([width, height]);
        }

        return document;
    }

    async function coverSize(
        document: PDFDocument,
    ): Promise<{ width: number; height: number }> {
        const cover = await handler.readCover(
            Buffer.from(await document.save()),
        );

        expect(cover?.subarray(0, 3)).toEqual(JPEG_MAGIC);

        const image = await loadImage(cover ?? Buffer.alloc(0));

        return { width: image.width, height: image.height };
    }

    it('draws the first page as the cover, its proportions kept', async () => {
        const a4 = await pages([595, 842], [842, 595]);

        expect(await coverSize(a4)).toEqual({ width: 1000, height: 1415 });
    });

    it('fits a page of any shape into the cover box', async () => {
        expect(await coverSize(await pages([842, 595]))).toEqual({
            width: 1000,
            height: 707,
        });
        expect(await coverSize(await pages([100, 1000]))).toEqual({
            width: 150,
            height: 1500,
        });
    });

    it('draws the first page as it is rotated', async () => {
        const rotated = await pages([595, 842]);

        rotated.getPage(0).setRotation(degrees(90));

        expect(await coverSize(rotated)).toEqual({ width: 1000, height: 707 });
    });

    async function pngCover(width: number, height: number) {
        return {
            data: await realImage(width, height, 'png'),
            type: { mediaType: 'image/png', extension: '.png' },
        };
    }

    it('replaces the first page with the image', async () => {
        const document = await pages([595, 842], [842, 595]);
        const written = await PDFDocument.load(
            await handler.writeCover(
                Buffer.from(await document.save()),
                await pngCover(200, 400),
                'replace',
            ),
        );

        expect(written.getPageCount()).toBe(2);
        expect(written.getPage(0).getSize()).toEqual({
            width: 595,
            height: 1190,
        });
        expect(written.getPage(1).getSize()).toEqual({
            width: 842,
            height: 595,
        });
    });

    it('adds the image as a new first page', async () => {
        const document = await pages([595, 842]);

        document.getPage(0).setRotation(degrees(90));

        const written = await PDFDocument.load(
            await handler.writeCover(
                Buffer.from(await document.save()),
                {
                    data: await realImage(100, 100, 'jpeg'),
                    type: { mediaType: 'image/jpeg', extension: '.jpg' },
                },
                'add',
            ),
        );

        expect(written.getPageCount()).toBe(2);
        // The rotated page shows 842 points wide.
        expect(written.getPage(0).getSize()).toEqual({
            width: 842,
            height: 842,
        });
        expect(written.getPage(1).getRotation().angle).toBe(90);
    });
});

describe('FileMetadataService', () => {
    const service = new FileMetadataService();
    const garbage = Buffer.from('not an e-book');

    it('reads nothing from a file it cannot parse', async () => {
        expect(await service.read(EbookFormat.EPUB, garbage)).toEqual(
            EMPTY_FILE_METADATA,
        );
        expect(await service.read(EbookFormat.FB2, garbage)).toEqual(
            EMPTY_FILE_METADATA,
        );
        expect(await service.read(EbookFormat.PDF, garbage)).toEqual(
            EMPTY_FILE_METADATA,
        );
    });

    it('tells a file it cannot parse from one without a cover', async () => {
        for (const format of [
            EbookFormat.EPUB,
            EbookFormat.FB2,
            EbookFormat.PDF,
        ]) {
            expect(await service.readCover(format, garbage)).toEqual({
                kind: 'unparsable',
            });
        }
    });

    it('reads a cover image with the type its bytes show', async () => {
        const file = await writeZip([
            { name: 'mimetype', data: Buffer.from('application/epub+zip') },
            {
                name: 'META-INF/container.xml',
                data: Buffer.from(
                    '<container><rootfiles><rootfile full-path="content.opf"/></rootfiles></container>',
                ),
            },
            {
                name: 'content.opf',
                data: Buffer.from(`<package>
  <metadata><meta name="cover" content="img"/></metadata>
  <manifest><item id="img" href="cover.jpg" media-type="image/jpeg"/></manifest>
</package>`),
            },
            { name: 'cover.jpg', data: PNG },
        ]);

        expect(await service.readCover(EbookFormat.EPUB, file)).toEqual({
            kind: 'found',
            cover: {
                data: PNG,
                type: { mediaType: 'image/png', extension: '.png' },
            },
        });
    });

    it('reads no cover when the named cover is not a raster image', async () => {
        const file = await writeZip([
            { name: 'mimetype', data: Buffer.from('application/epub+zip') },
            {
                name: 'META-INF/container.xml',
                data: Buffer.from(
                    '<container><rootfiles><rootfile full-path="content.opf"/></rootfiles></container>',
                ),
            },
            {
                name: 'content.opf',
                data: Buffer.from(`<package>
  <metadata><meta name="cover" content="img"/></metadata>
  <manifest><item id="img" href="cover.svg" media-type="image/svg+xml"/></manifest>
</package>`),
            },
            { name: 'cover.svg', data: Buffer.from('<svg/>') },
        ]);

        expect(await service.readCover(EbookFormat.EPUB, file)).toEqual({
            kind: 'none',
        });
    });

    it('returns a file it cannot parse unchanged', async () => {
        expect(await service.write(EbookFormat.EPUB, garbage, EDITED)).toBe(
            garbage,
        );
    });
});

/** Encodes text as Windows-1251; enough of it for Russian test documents. */
function windows1251(source: string): Buffer {
    const bytes = [...source].map((character) => {
        const code = character.charCodeAt(0);

        if (code < 0x80) {
            return code;
        }

        if (code >= 0x410 && code <= 0x44f) {
            return code - 0x410 + 0xc0;
        }

        if (character === 'Ё') {
            return 0xa8;
        }

        if (character === 'ё') {
            return 0xb8;
        }

        throw new Error(`Not in the test encoding: ${character}`);
    });

    return Buffer.from(bytes);
}
