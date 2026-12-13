import { posix } from 'node:path';

import type {
    FileCustomField,
    FileMetadata,
    FileMetadataHandler,
} from './file-metadata';
import {
    htmlToText,
    normalizeFileMetadata,
    paragraphsToHtml,
} from './normalize';
import {
    attributeOf,
    buildXml,
    childElements,
    childrenOf,
    element,
    firstChildElement,
    indentationOf,
    isWhitespaceText,
    localNameOf,
    parseXml,
    rawAttributeOf,
    rawTextOf,
    tagOf,
    text,
    textElement,
    textOf,
    withAttribute,
    withChildren,
    type XmlNode,
} from './xml-tree';
import { writeZip, type ZipEntry, ZipReader } from './zip';

const CONTAINER_PATH = 'META-INF/container.xml';
const DC_NAMESPACE = 'http://purl.org/dc/elements/1.1/';
/** Dublin Core is bound to this prefix in every OPF seen in practice. */
const DC_PREFIX = 'dc';

/** EPUB 2 names the cover's manifest item in a <meta name="cover">. */
const COVER_META_NAME = 'cover';
/** EPUB 3 marks the cover's manifest item with this property. */
const COVER_IMAGE_PROPERTY = 'cover-image';

const CALIBRE_SERIES = 'calibre:series';
const CALIBRE_SERIES_INDEX = 'calibre:series_index';

/**
 * Named <meta> elements that belong to reading systems and tools, not to
 * the user: never read as custom fields, never touched on write.
 */
const RESERVED_META_NAMES: readonly string[] = [
    COVER_META_NAME,
    'generator',
    'Sigil version',
];
const RESERVED_META_PREFIXES: readonly string[] = [
    'calibre:',
    'dcterms:',
    'rendition:',
    'schema:',
    'media:',
    'ibooks:',
    'a11y:',
];

/** The Dublin Core elements the default fields map to. */
const MANAGED_DC_ELEMENTS: readonly string[] = [
    'title',
    'creator',
    'language',
    'publisher',
    'date',
    'description',
    'subject',
];

interface Package {
    readonly opfPath: string;
    /** The whole OPF document. */
    readonly document: XmlNode[];
    /** The <package> element. */
    readonly root: XmlNode;
    readonly metadata: XmlNode;
    /** The <manifest> element; null in a package that lacks one. */
    readonly manifest: XmlNode | null;
}

/**
 * EPUB 2 and 3: the OPF package's <metadata>, Dublin Core elements plus
 * Calibre's series convention, which most readers understand.
 */
export class EpubMetadataHandler implements FileMetadataHandler {
    public async read(data: Buffer): Promise<FileMetadata> {
        const zip = await ZipReader.open(data);
        const { metadata } = await readPackage(zip);

        const dc = (name: string): XmlNode[] => childElements(metadata, name);
        const first = (name: string): string | null => {
            const found = dc(name)[0];

            return found === undefined ? null : textOf(found);
        };
        const metas = namedMetas(metadata);
        const collection = collectionOf(metadata);
        // Raw text: its line breaks may be the only paragraph marks.
        const description = dc('description')[0];

        return normalizeFileMetadata({
            title: first('title'),
            authors: dc('creator')
                .filter((creator) => isAuthor(creator, metadata))
                .map(textOf),
            language: first('language'),
            publisher: first('publisher'),
            date: first('date'),
            // An identifier without a scheme may still be a bare ISBN.
            isbnCandidates: dc('identifier')
                .filter(
                    (identifier) =>
                        isIsbnIdentifier(identifier) ||
                        attributeOf(identifier, 'scheme') === null,
                )
                .map(textOf),
            series: metas.get(CALIBRE_SERIES) ?? collection?.name ?? null,
            seriesNumber:
                metas.get(CALIBRE_SERIES_INDEX) ?? collection?.position ?? null,
            description:
                description === undefined
                    ? null
                    : htmlToText(rawTextOf(description)),
            tags: dc('subject').map(textOf),
            custom: [...metas.entries()]
                .filter(([name]) => !isReservedMeta(name))
                .map(([name, value]) => ({ name, value })),
        });
    }

    public async write(data: Buffer, metadata: FileMetadata): Promise<Buffer> {
        const zip = await ZipReader.open(data);
        const pkg = await readPackage(zip);
        const opf = buildXml(replacePackageMetadata(pkg, metadata));

        const entries: ZipEntry[] = [];
        const names = zip.names.filter((name) => !name.endsWith('/'));

        // The mimetype entry must come first for the archive to be an EPUB.
        names.sort(
            (left, right) =>
                Number(right === 'mimetype') - Number(left === 'mimetype'),
        );

        for (const name of names) {
            const content =
                name === pkg.opfPath
                    ? Buffer.from(opf, 'utf8')
                    : await zip.read(name);

            if (content !== null) {
                entries.push({ name, data: content });
            }
        }

        return writeZip(entries);
    }

    public async readCover(data: Buffer): Promise<Buffer | null> {
        const zip = await ZipReader.open(data);
        const pkg = await readPackage(zip);
        const href = coverHref(pkg);

        return href === null ? null : zip.read(resolveHref(pkg.opfPath, href));
    }
}

async function readPackage(zip: ZipReader): Promise<Package> {
    const container = await zip.read(CONTAINER_PATH);

    if (container === null) {
        throw new Error('The EPUB has no container.xml');
    }

    const rootfile = findElement(
        parseXml(container.toString('utf8')),
        'rootfile',
    );
    const opfPath =
        rootfile === null ? null : attributeOf(rootfile, 'full-path');

    if (opfPath === null) {
        throw new Error('The EPUB container names no package document');
    }

    const opf = await zip.read(posix.normalize(opfPath));

    if (opf === null) {
        throw new Error('The EPUB package document is missing');
    }

    const document = parseXml(opf.toString('utf8'));
    const root = document.find((node) => localNameOf(node) === 'package');
    const metadata =
        root === undefined ? null : firstChildElement(root, 'metadata');

    if (root === undefined || metadata === null) {
        throw new Error('The EPUB package document has no metadata');
    }

    return {
        opfPath: posix.normalize(opfPath),
        document,
        root,
        metadata,
        manifest: firstChildElement(root, 'manifest'),
    };
}

/**
 * The path of the cover image, relative to the package document: the item
 * EPUB 3 marks as the cover image, or else the one EPUB 2 names.
 */
function coverHref(pkg: Package): string | null {
    const items =
        pkg.manifest === null ? [] : childElements(pkg.manifest, 'item');
    const marked = items.find((item) =>
        (attributeOf(item, 'properties') ?? '')
            .split(/\s+/)
            .includes(COVER_IMAGE_PROPERTY),
    );

    if (marked !== undefined) {
        return attributeOf(marked, 'href');
    }

    const named = namedMetas(pkg.metadata).get(COVER_META_NAME);

    if (named === undefined) {
        return null;
    }

    // The meta should name the item's id, but some files name its path.
    const item =
        items.find((candidate) => attributeOf(candidate, 'id') === named) ??
        items.find((candidate) => attributeOf(candidate, 'href') === named);

    return item === undefined ? null : attributeOf(item, 'href');
}

/** A manifest href as an archive entry name: relative to the package, decoded. */
function resolveHref(opfPath: string, href: string): string {
    const path = decodeURIComponent(href.split('#', 1)[0] ?? '');

    return posix.normalize(posix.join(posix.dirname(opfPath), path));
}

/** Depth-first search for the first element with a local name. */
function findElement(
    nodes: readonly XmlNode[],
    localName: string,
): XmlNode | null {
    for (const node of nodes) {
        if (localNameOf(node) === localName) {
            return node;
        }

        const found = findElement(childrenOf(node), localName);

        if (found !== null) {
            return found;
        }
    }

    return null;
}

/** EPUB 2 style <meta name content>, by name; the first one of a name wins. */
function namedMetas(metadata: XmlNode): Map<string, string> {
    const metas = new Map<string, string>();

    for (const meta of childElements(metadata, 'meta')) {
        const name = attributeOf(meta, 'name');
        const content = attributeOf(meta, 'content');

        if (name !== null && content !== null && !metas.has(name)) {
            metas.set(name, content);
        }
    }

    return metas;
}

/** EPUB 3 refining metas: property → value, for the element with this id. */
function refinementsOf(
    metadata: XmlNode,
    id: string | null,
): Map<string, string> {
    const refinements = new Map<string, string>();

    if (id === null) {
        return refinements;
    }

    for (const meta of childElements(metadata, 'meta')) {
        const property = attributeOf(meta, 'property');

        if (attributeOf(meta, 'refines') === `#${id}` && property !== null) {
            refinements.set(property, textOf(meta));
        }
    }

    return refinements;
}

/** A creator without a role, or with the author role, in EPUB 2 or 3 form. */
function isAuthor(creator: XmlNode, metadata: XmlNode): boolean {
    const role =
        attributeOf(creator, 'role') ??
        refinementsOf(metadata, attributeOf(creator, 'id')).get('role') ??
        null;

    return role === null || role === 'aut';
}

/** EPUB 3 series: a belongs-to-collection meta and its group position. */
function collectionOf(
    metadata: XmlNode,
): { name: string; position: string | null } | null {
    const collection = childElements(metadata, 'meta').find(
        (meta) =>
            attributeOf(meta, 'property') === 'belongs-to-collection' &&
            attributeOf(meta, 'refines') === null,
    );

    if (collection === undefined) {
        return null;
    }

    const refinements = refinementsOf(metadata, attributeOf(collection, 'id'));
    const type = refinements.get('collection-type');

    if (type !== undefined && type !== 'series') {
        return null;
    }

    return {
        name: textOf(collection),
        position: refinements.get('group-position') ?? null,
    };
}

function isReservedMeta(name: string): boolean {
    return (
        RESERVED_META_NAMES.includes(name) ||
        RESERVED_META_PREFIXES.some((prefix) => name.startsWith(prefix))
    );
}

/** The OPF document with the managed metadata replaced. */
function replacePackageMetadata(
    pkg: Package,
    metadata: FileMetadata,
): XmlNode[] {
    const uniqueIdentifierId = attributeOf(pkg.root, 'unique-identifier');
    const children = childrenOf(pkg.metadata);
    const indent = indentationOf(children);

    const managed = new Set(
        children.filter((child) =>
            isManaged(child, pkg.metadata, metadata, uniqueIdentifierId),
        ),
    );
    const removedIds = new Set(
        [...managed]
            .map((child) => attributeOf(child, 'id'))
            .filter((id) => id !== null),
    );
    // Refinements of removed elements would point at nothing.
    const isRemoved = (child: XmlNode): boolean => {
        const refines =
            localNameOf(child) === 'meta'
                ? attributeOf(child, 'refines')
                : null;

        return (
            managed.has(child) ||
            (refines !== null && removedIds.has(refines.slice(1)))
        );
    };

    const survivors: XmlNode[] = [];

    for (const child of children) {
        if (!isRemoved(child)) {
            survivors.push(child);
        } else if (isWhitespaceText(survivors[survivors.length - 1])) {
            // The removed element's line goes with it.
            survivors.pop();
        }
    }

    const added = managedElements(pkg, metadata, uniqueIdentifierId);
    const trailing = trailingWhitespace(survivors);
    const body = trailing === null ? survivors : survivors.slice(0, -1);
    const newChildren = [
        ...body,
        ...added.flatMap((node) => [text(indent === '' ? '\n' : indent), node]),
        trailing ?? text('\n'),
    ];

    let newMetadata = withChildren(pkg.metadata, newChildren);

    if (!declaresDc(pkg.metadata) && !declaresDc(pkg.root)) {
        newMetadata = withAttribute(
            newMetadata,
            `xmlns:${DC_PREFIX}`,
            DC_NAMESPACE,
        );
    }

    const newRoot = withChildren(
        pkg.root,
        childrenOf(pkg.root).map((child) =>
            child === pkg.metadata ? newMetadata : child,
        ),
    );

    return pkg.document.map((node) => (node === pkg.root ? newRoot : node));
}

/** Whether the element is one the application rewrites from its fields. */
function isManaged(
    child: XmlNode,
    metadataElement: XmlNode,
    metadata: FileMetadata,
    uniqueIdentifierId: string | null,
): boolean {
    const name = localNameOf(child);

    if (name === null) {
        return false;
    }

    if (MANAGED_DC_ELEMENTS.includes(name) && isDublinCore(child)) {
        // A package must keep a title and a language; without a value of
        // its own the application leaves the file's.
        if (name === 'title' && metadata.title === null) {
            return false;
        }

        if (name === 'language' && metadata.language === null) {
            return false;
        }

        // Only creators in an author role are the application's authors.
        if (name === 'creator') {
            return isAuthor(child, metadataElement);
        }

        return true;
    }

    if (name === 'identifier' && isDublinCore(child)) {
        return (
            attributeOf(child, 'id') !== uniqueIdentifierId &&
            isIsbnIdentifier(child)
        );
    }

    if (name === 'meta') {
        const metaName = attributeOf(child, 'name');

        if (metaName === CALIBRE_SERIES || metaName === CALIBRE_SERIES_INDEX) {
            return true;
        }

        if (attributeOf(child, 'property') === 'belongs-to-collection') {
            return true;
        }

        return (
            metaName !== null &&
            metadata.custom.some((field) => field.name === metaName)
        );
    }

    return false;
}

function managedElements(
    pkg: Package,
    metadata: FileMetadata,
    uniqueIdentifierId: string | null,
): XmlNode[] {
    const dc = (name: string): string => `${DC_PREFIX}:${name}`;
    const nodes: XmlNode[] = [];

    if (metadata.title !== null) {
        nodes.push(textElement(dc('title'), metadata.title));
    }

    for (const author of metadata.authors) {
        nodes.push(textElement(dc('creator'), author));
    }

    if (metadata.language !== null) {
        nodes.push(textElement(dc('language'), metadata.language));
    }

    if (metadata.publisher !== null) {
        nodes.push(textElement(dc('publisher'), metadata.publisher));
    }

    if (metadata.year !== null) {
        nodes.push(textElement(dc('date'), formatYear(metadata.year)));
    }

    if (
        metadata.isbn !== null &&
        !uniqueIdentifierIsIsbn(pkg, uniqueIdentifierId)
    ) {
        nodes.push(textElement(dc('identifier'), `urn:isbn:${metadata.isbn}`));
    }

    // Reading systems show the description as HTML.
    if (metadata.description !== null) {
        nodes.push(
            textElement(
                dc('description'),
                paragraphsToHtml(metadata.description),
            ),
        );
    }

    for (const tag of metadata.tags) {
        nodes.push(textElement(dc('subject'), tag));
    }

    if (metadata.series !== null) {
        nodes.push(
            element(
                'meta',
                { name: CALIBRE_SERIES, content: metadata.series },
                [],
            ),
        );

        if (metadata.seriesNumber !== null) {
            nodes.push(
                element(
                    'meta',
                    {
                        name: CALIBRE_SERIES_INDEX,
                        content: String(metadata.seriesNumber),
                    },
                    [],
                ),
            );
        }
    }

    for (const field of metadata.custom) {
        if (field.value !== null && !isReservedMeta(field.name)) {
            nodes.push(customMeta(field));
        }
    }

    return nodes;
}

function customMeta(field: FileCustomField): XmlNode {
    return element(
        'meta',
        { name: field.name, content: field.value ?? '' },
        [],
    );
}

/** The ISBN unique identifier stays in place; it identifies the package. */
function uniqueIdentifierIsIsbn(
    pkg: Package,
    uniqueIdentifierId: string | null,
): boolean {
    return childElements(pkg.metadata, 'identifier').some(
        (identifier) =>
            attributeOf(identifier, 'id') === uniqueIdentifierId &&
            isIsbnIdentifier(identifier),
    );
}

function isIsbnIdentifier(identifier: XmlNode): boolean {
    return (
        attributeOf(identifier, 'scheme')?.toUpperCase() === 'ISBN' ||
        /^\s*(urn:)?isbn:/i.test(textOf(identifier))
    );
}

function isDublinCore(node: XmlNode): boolean {
    return (tagOf(node) ?? '').startsWith(`${DC_PREFIX}:`);
}

function declaresDc(node: XmlNode): boolean {
    return rawAttributeOf(node, `xmlns:${DC_PREFIX}`) !== null;
}

function trailingWhitespace(children: readonly XmlNode[]): XmlNode | null {
    const last = children[children.length - 1];

    return last !== undefined && isWhitespaceText(last) ? last : null;
}

/** A year as a W3C date: four digits, signed when before the common era. */
function formatYear(year: number): string {
    const digits = String(Math.abs(year)).padStart(4, '0');

    return year < 0 ? `-${digits}` : digits;
}
