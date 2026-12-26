import { posix } from 'node:path';

import type { CoverPlacement } from '@coorpus/rest-contract';

import type { CoverImage } from './cover-image';
import {
    type FileMetadata,
    type FileMetadataHandler,
    SERIES_NAME,
    SERIES_NUMBER_NAME,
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
/** The id and file name a cover added to a package without one gets. */
const ADDED_COVER_NAME = 'cover-image';

/**
 * Where Calibre keeps the series. Not read, but removed on write, so that
 * the file does not hold a second series.
 */
const CALIBRE_SERIES_NAMES: readonly string[] = [
    'calibre:series',
    'calibre:series_index',
];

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
 * named metas. The series is a named meta too, as EPUB 2 has no place for
 * it; the collection of an EPUB 3 is read as one, and replaced on write.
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
        const { series, seriesNumber } = seriesOf(metadata);
        // Raw text: its line breaks may be the only paragraph marks.
        const description = dc('description')[0];

        return normalizeFileMetadata({
            title: first('title'),
            authors: dc('creator')
                .filter((creator) => isAuthor(creator, metadata))
                .map(textOf),
            language: first('language'),
            publisher: dc('publisher').map(textOf),
            date: first('date'),
            // An identifier without a scheme may still be a bare ISBN.
            isbnCandidates: dc('identifier')
                .filter(
                    (identifier) =>
                        isIsbnIdentifier(identifier) ||
                        attributeOf(identifier, 'scheme') === null,
                )
                .map(textOf),
            series,
            seriesNumber,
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

        return rebuildZip(
            zip,
            new Map([[pkg.opfPath, Buffer.from(opf, 'utf8')]]),
        );
    }

    public async readCover(data: Buffer): Promise<Buffer | null> {
        const zip = await ZipReader.open(data);
        const pkg = await readPackage(zip);
        const item = coverItem(pkg);

        return item === null
            ? null
            : zip.read(resolveHref(pkg.opfPath, item.href));
    }

    /**
     * The cover item's image is replaced, the item keeping its path, so
     * whatever shows it (a cover page, say) shows the new one. A package
     * without a cover gets a new image item, named as the cover in both the
     * EPUB 2 and the EPUB 3 way.
     */
    public async writeCover(
        data: Buffer,
        cover: CoverImage,
        placement: CoverPlacement,
    ): Promise<Buffer> {
        if (placement !== 'replace') {
            throw new Error('An EPUB cover can only be replaced');
        }

        const zip = await ZipReader.open(data);
        const pkg = await readPackage(zip);
        const item = coverItem(pkg);
        const { document, href } =
            item === null
                ? addCoverItem(pkg, zip, cover)
                : {
                      document: replaceInPackage(pkg, [
                          [
                              item.node,
                              withAttribute(
                                  item.node,
                                  'media-type',
                                  cover.type.mediaType,
                              ),
                          ],
                      ]),
                      href: item.href,
                  };

        return rebuildZip(
            zip,
            new Map([
                [pkg.opfPath, Buffer.from(buildXml(document), 'utf8')],
                [resolveHref(pkg.opfPath, href), cover.data],
            ]),
        );
    }
}

/**
 * The archive with some entries' content replaced; replaced names the
 * archive lacks are added at the end. The mimetype entry goes first, as an
 * EPUB requires.
 */
async function rebuildZip(
    zip: ZipReader,
    replaced: ReadonlyMap<string, Buffer>,
): Promise<Buffer> {
    const names = zip.names.filter((name) => !name.endsWith('/'));

    names.sort(
        (left, right) =>
            Number(right === 'mimetype') - Number(left === 'mimetype'),
    );

    const entries: ZipEntry[] = [];

    for (const name of names) {
        const content = replaced.get(name) ?? (await zip.read(name));

        if (content !== null) {
            entries.push({ name, data: content });
        }
    }

    for (const [name, content] of replaced) {
        if (!names.includes(name)) {
            entries.push({ name, data: content });
        }
    }

    return writeZip(entries);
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
 * The cover image's manifest item and its path, relative to the package
 * document: the item EPUB 3 marks as the cover image, or else the one
 * EPUB 2 names.
 */
function coverItem(pkg: Package): { node: XmlNode; href: string } | null {
    const items =
        pkg.manifest === null ? [] : childElements(pkg.manifest, 'item');
    const named = namedMetas(pkg.metadata).get(COVER_META_NAME);
    const item =
        items.find((candidate) =>
            (attributeOf(candidate, 'properties') ?? '')
                .split(/\s+/)
                .includes(COVER_IMAGE_PROPERTY),
        ) ??
        (named === undefined
            ? undefined
            : // The meta should name the item's id, but some name its path.
              (items.find(
                  (candidate) => attributeOf(candidate, 'id') === named,
              ) ??
              items.find(
                  (candidate) => attributeOf(candidate, 'href') === named,
              )));
    const href = item === undefined ? null : attributeOf(item, 'href');

    return item === undefined || href === null ? null : { node: item, href };
}

/**
 * The OPF document with a new image item for the cover, and the path the
 * image goes to. The item gets an id and a path nothing else uses; the
 * cover meta, if there is one naming nothing, is pointed at it.
 */
function addCoverItem(
    pkg: Package,
    zip: ZipReader,
    cover: CoverImage,
): { document: XmlNode[]; href: string } {
    if (pkg.manifest === null) {
        throw new Error('The EPUB package has no manifest');
    }

    const items = childElements(pkg.manifest, 'item');
    const ids = new Set(
        [...items, ...childrenOf(pkg.metadata)]
            .map((node) => attributeOf(node, 'id'))
            .filter((id) => id !== null),
    );
    const paths = new Set([
        ...zip.names,
        ...items
            .map((item) => attributeOf(item, 'href'))
            .filter((href) => href !== null)
            .map((href) => resolveHref(pkg.opfPath, href)),
    ]);
    const id = unique(ADDED_COVER_NAME, '', (candidate) => ids.has(candidate));
    const href = unique(ADDED_COVER_NAME, cover.type.extension, (candidate) =>
        paths.has(resolveHref(pkg.opfPath, candidate)),
    );
    const isEpub3 = (attributeOf(pkg.root, 'version') ?? '').startsWith('3');
    const item = element(
        'item',
        isEpub3
            ? {
                  id,
                  href,
                  'media-type': cover.type.mediaType,
                  properties: COVER_IMAGE_PROPERTY,
              }
            : { id, href, 'media-type': cover.type.mediaType },
        [],
    );
    const coverMeta = childElements(pkg.metadata, 'meta').find(
        (meta) => attributeOf(meta, 'name') === COVER_META_NAME,
    );
    const metadata =
        coverMeta === undefined
            ? withAppendedChild(
                  pkg.metadata,
                  element('meta', { name: COVER_META_NAME, content: id }, []),
              )
            : withChildren(
                  pkg.metadata,
                  childrenOf(pkg.metadata).map((child) =>
                      child === coverMeta
                          ? withAttribute(child, 'content', id)
                          : child,
                  ),
              );

    return {
        document: replaceInPackage(pkg, [
            [pkg.manifest, withAppendedChild(pkg.manifest, item)],
            [pkg.metadata, metadata],
        ]),
        href,
    };
}

/** The OPF document with nodes replaced, at any depth below <package>. */
function replaceInPackage(
    pkg: Package,
    replacements: readonly (readonly [XmlNode, XmlNode])[],
): XmlNode[] {
    const replacement = new Map(replacements);
    const rebuilt = (node: XmlNode): XmlNode => {
        const replaced = replacement.get(node);

        if (replaced !== undefined) {
            return replaced;
        }

        return tagOf(node) === null
            ? node
            : withChildren(node, childrenOf(node).map(rebuilt));
    };

    return pkg.document.map((node) =>
        node === pkg.root ? rebuilt(node) : node,
    );
}

/** The element with a child added last, on a line of its own. */
function withAppendedChild(parent: XmlNode, child: XmlNode): XmlNode {
    const children = childrenOf(parent);
    const indent = indentationOf(children);
    const trailing = trailingWhitespace(children);
    const body = trailing === null ? children : children.slice(0, -1);

    return withChildren(parent, [
        ...body,
        text(indent === '' ? '\n' : indent),
        child,
        trailing ?? text('\n'),
    ]);
}

/** The name, or the name with the lowest counter, that is not taken. */
function unique(
    name: string,
    extension: string,
    isTaken: (candidate: string) => boolean,
): string {
    let candidate = `${name}${extension}`;

    for (let counter = 2; isTaken(candidate); counter += 1) {
        candidate = `${name}-${String(counter)}${extension}`;
    }

    return candidate;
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

/** The series by the application's names, or else an EPUB 3 collection. */
function seriesOf(metadata: XmlNode): {
    series: string | null;
    seriesNumber: string | null;
} {
    const contentOf = (name: string): string | null => {
        const meta = childElements(metadata, 'meta').find((candidate) =>
            isMetaNamed(candidate, name),
        );

        return meta === undefined ? null : attributeOf(meta, 'content');
    };
    const series = contentOf(SERIES_NAME);
    const seriesNumber = contentOf(SERIES_NUMBER_NAME);

    // The number belongs to the series it is read with.
    if (series !== null || seriesNumber !== null) {
        return { series, seriesNumber };
    }

    const collection = collectionOf(metadata);

    return {
        series: collection?.name ?? null,
        seriesNumber: collection?.position ?? null,
    };
}

/** Whether the <meta> has this name, in any letter case. */
function isMetaNamed(meta: XmlNode, name: string): boolean {
    return attributeOf(meta, 'name')?.toLowerCase() === name.toLowerCase();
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

        if (
            isMetaNamed(child, SERIES_NAME) ||
            isMetaNamed(child, SERIES_NUMBER_NAME) ||
            CALIBRE_SERIES_NAMES.includes(metaName ?? '')
        ) {
            return true;
        }

        if (attributeOf(child, 'property') === 'belongs-to-collection') {
            return true;
        }

        return (
            metaName !== null &&
            !isReservedMeta(metaName) &&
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

    for (const publisher of metadata.publisher) {
        nodes.push(textElement(dc('publisher'), publisher));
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
        nodes.push(namedMeta(SERIES_NAME, metadata.series));
    }

    if (metadata.seriesNumber !== null) {
        nodes.push(
            namedMeta(SERIES_NUMBER_NAME, String(metadata.seriesNumber)),
        );
    }

    for (const field of metadata.custom) {
        if (field.value !== null && !isReservedMeta(field.name)) {
            nodes.push(namedMeta(field.name, field.value));
        }
    }

    return nodes;
}

function namedMeta(name: string, content: string): XmlNode {
    return element('meta', { name, content }, []);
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
