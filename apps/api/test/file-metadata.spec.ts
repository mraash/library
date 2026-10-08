import { EbookFormat } from '@coorpus/prisma-client';
import { PDFDict, PDFDocument, PDFHexString, PDFName } from 'pdf-lib';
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
    ZipReader,
} from '../src/features/metadata/file-metadata/zip';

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

    async function epub(metadata: string): Promise<Buffer> {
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
  <manifest><item id="c1" href="c1.xhtml" media-type="application/xhtml+xml"/></manifest>
  <spine><itemref idref="c1"/></spine>
</package>`),
            },
            { name: 'OEBPS/c1.xhtml', data: Buffer.from('<html/>') },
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
