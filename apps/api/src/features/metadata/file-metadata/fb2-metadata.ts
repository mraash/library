import type { CoverPlacement } from '@coorpus/rest-contract';

import type { CoverImage } from './cover-image';
import {
    type FileMetadata,
    type FileMetadataHandler,
    joinPublishers,
    splitPublishers,
} from './file-metadata';
import { normalizeFileMetadata } from './normalize';
import {
    attributeOf,
    buildXml,
    childElements,
    childrenOf,
    element,
    elementSpan,
    firstChildElement,
    indentationOf,
    localNameOf,
    paragraphTextOf,
    parseXml,
    text,
    textElement,
    textOf,
    withChildren,
    type XmlNode,
} from './xml-tree';

const DESCRIPTION_TAG = 'description';

/** An opening <binary> tag; its attributes are the first group. */
const BINARY_OPENING = /<binary(\s[^>]*)?>/g;
const BINARY_CLOSING = '</binary>';
const ID_ATTRIBUTE = /(?:^|\s)id\s*=\s*(["'])(.*?)\1/;
const ROOT_CLOSING = '</FictionBook>';

const XLINK_NAMESPACE = 'http://www.w3.org/1999/xlink';
/** The prefix FictionBook files conventionally bind XLink to. */
const DEFAULT_XLINK_PREFIX = 'l';
/** The binary id a cover added to a document without one gets. */
const ADDED_COVER_ID = 'cover';

/** The order FictionBook 2.0 requires inside <title-info>. */
const TITLE_INFO_ORDER: readonly string[] = [
    'genre',
    'author',
    'book-title',
    'annotation',
    'keywords',
    'date',
    'coverpage',
    'lang',
    'src-lang',
    'translator',
    'sequence',
];

/** The order FictionBook 2.0 requires inside <publish-info>. */
const PUBLISH_INFO_ORDER: readonly string[] = [
    'book-name',
    'publisher',
    'city',
    'year',
    'isbn',
    'sequence',
];

/** The order FictionBook 2.0 requires inside <description>. */
const DESCRIPTION_ORDER: readonly string[] = [
    'title-info',
    'src-title-info',
    'document-info',
    'publish-info',
    'custom-info',
    'output',
];

/**
 * FictionBook 2: <description> holds <title-info>, <publish-info> and any
 * number of <custom-info info-type="…">. Only that block is parsed and
 * rewritten; the body, often megabytes of text and images, is left as is.
 */
export class Fb2MetadataHandler implements FileMetadataHandler {
    public read(data: Buffer): Promise<FileMetadata> {
        const description = parseDescription(decode(data));
        const titleInfo = firstChildElement(description.node, 'title-info');
        const publishInfo = firstChildElement(description.node, 'publish-info');
        const fromTitle = (name: string): XmlNode | null =>
            titleInfo === null ? null : firstChildElement(titleInfo, name);
        const fromPublish = (name: string): XmlNode | null =>
            publishInfo === null ? null : firstChildElement(publishInfo, name);
        const sequence = fromTitle('sequence');
        const date = fromTitle('date');
        const annotation = fromTitle('annotation');

        return Promise.resolve(
            normalizeFileMetadata({
                title: optionalText(fromTitle('book-title')),
                authors:
                    titleInfo === null
                        ? []
                        : childElements(titleInfo, 'author').map(authorName),
                language: optionalText(fromTitle('lang')),
                publisher: splitPublishers(
                    optionalText(fromPublish('publisher')),
                ),
                date:
                    optionalText(fromPublish('year')) ??
                    (date === null
                        ? null
                        : (attributeOf(date, 'value') ?? textOf(date))),
                isbnCandidates: [optionalText(fromPublish('isbn')) ?? ''],
                series:
                    sequence === null ? null : attributeOf(sequence, 'name'),
                seriesNumber:
                    sequence === null ? null : attributeOf(sequence, 'number'),
                description:
                    annotation === null ? null : paragraphTextOf(annotation),
                tags: (optionalText(fromTitle('keywords')) ?? '').split(/[,;]/),
                custom: childElements(description.node, 'custom-info').map(
                    (info) => ({
                        name: attributeOf(info, 'info-type') ?? '',
                        value: textOf(info),
                    }),
                ),
            }),
        );
    }

    public write(data: Buffer, metadata: FileMetadata): Promise<Buffer> {
        const source = toUtf8Declaration(decode(data));
        const description = parseDescription(source);
        const rewritten = buildXml([
            rewriteDescription(description.node, metadata),
        ]);

        return Promise.resolve(
            Buffer.from(
                source.slice(0, description.start) +
                    rewritten +
                    source.slice(description.end),
                'utf8',
            ),
        );
    }

    /** The image <coverpage> links to, kept base64-encoded in a <binary>. */
    public readCover(data: Buffer): Promise<Buffer | null> {
        const source = decode(data);
        const titleInfo = firstChildElement(
            parseDescription(source).node,
            'title-info',
        );
        const id = titleInfo === null ? null : coverBinaryId(titleInfo);
        const content =
            id === null ? null : (findBinary(source, id)?.content ?? null);

        return Promise.resolve(
            content === null ? null : Buffer.from(content, 'base64'),
        );
    }

    public writeCover(
        data: Buffer,
        cover: CoverImage,
        placement: CoverPlacement,
    ): Promise<Buffer> {
        // Run inside a promise, so that a file it cannot change rejects.
        return Promise.resolve().then(() => withCover(data, cover, placement));
    }
}

/**
 * The document with the image as its cover: the <binary> the cover page
 * links to takes it. A document without a cover page gets one, linking to a
 * new <binary> at its end.
 */
function withCover(
    data: Buffer,
    cover: CoverImage,
    placement: CoverPlacement,
): Buffer {
    if (placement !== 'replace') {
        throw new Error('An FB2 cover can only be replaced');
    }

    const source = toUtf8Declaration(decode(data));
    const titleInfo = firstChildElement(
        parseDescription(source).node,
        'title-info',
    );

    if (titleInfo === null) {
        throw new Error('The FB2 document has no title-info');
    }

    const linkedId = coverBinaryId(titleInfo);
    const id = linkedId ?? uniqueBinaryId(source);
    const binary = binaryElement(id, cover);
    const existing = findBinary(source, id);
    // Binaries follow the body, so the description keeps its offsets.
    const withBinary =
        existing === null
            ? insertBeforeRootClosing(source, binary)
            : source.slice(0, existing.start) +
              binary +
              source.slice(existing.end);

    return Buffer.from(
        linkedId === null ? withCoverpage(withBinary, id) : withBinary,
        'utf8',
    );
}

/**
 * The id of the <binary> the cover page links to, or null when there is no
 * cover page or it links outside the document, which cannot be followed.
 */
function coverBinaryId(titleInfo: XmlNode): string | null {
    const coverpage = firstChildElement(titleInfo, 'coverpage');
    const image =
        coverpage === null ? null : firstChildElement(coverpage, 'image');
    const href = image === null ? null : attributeOf(image, 'href');

    return href?.startsWith('#') ? href.slice(1) : null;
}

/** The document with a cover page, linking to the binary, in title-info. */
function withCoverpage(source: string, id: string): string {
    const description = parseDescription(source);
    const titleInfo = firstChildElement(description.node, 'title-info');

    if (titleInfo === null) {
        throw new Error('The FB2 document has no title-info');
    }

    const prefix = xlinkPrefixOf(source);
    const image = element(
        'image',
        prefix === null
            ? {
                  [`xmlns:${DEFAULT_XLINK_PREFIX}`]: XLINK_NAMESPACE,
                  [`${DEFAULT_XLINK_PREFIX}:href`]: `#${id}`,
              }
            : { [`${prefix}:href`]: `#${id}` },
        [],
    );
    const rewritten = withChildren(
        description.node,
        childrenOf(description.node).map((child) =>
            child === titleInfo
                ? rebuild(titleInfo, TITLE_INFO_ORDER, {
                      coverpage: [element('coverpage', {}, [image])],
                  })
                : child,
        ),
    );

    return (
        source.slice(0, description.start) +
        buildXml([rewritten]) +
        source.slice(description.end)
    );
}

/** The prefix the root element binds XLink to, or null when it binds none. */
function xlinkPrefixOf(source: string): string | null {
    const root = /<FictionBook(\s[^>]*)?>/.exec(source)?.[1] ?? '';
    const declaration = new RegExp(
        `xmlns:([\\w.-]+)\\s*=\\s*["']${escapeRegExp(XLINK_NAMESPACE)}["']`,
    ).exec(root);

    return declaration?.[1] ?? null;
}

/** A binary id no <binary> in the document has yet. */
function uniqueBinaryId(source: string): string {
    let candidate = ADDED_COVER_ID;

    for (
        let counter = 2;
        findBinary(source, candidate) !== null;
        counter += 1
    ) {
        candidate = `${ADDED_COVER_ID}-${String(counter)}`;
    }

    return candidate;
}

function binaryElement(id: string, cover: CoverImage): string {
    return (
        `<binary id="${escapeAttribute(id)}" ` +
        `content-type="${cover.type.mediaType}">` +
        `${cover.data.toString('base64')}${BINARY_CLOSING}`
    );
}

function insertBeforeRootClosing(source: string, content: string): string {
    const at = source.lastIndexOf(ROOT_CLOSING);

    if (at === -1) {
        throw new Error('The FB2 document has no closing FictionBook tag');
    }

    return `${source.slice(0, at)}${content}\n${source.slice(at)}`;
}

function escapeAttribute(value: string): string {
    return value
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('"', '&quot;');
}

function escapeRegExp(value: string): string {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** The document as text, decoded with the encoding its prolog declares. */
function decode(data: Buffer): string {
    const prolog = data.subarray(0, 200).toString('latin1');
    const encoding = /encoding\s*=\s*["']([^"']+)["']/i.exec(prolog)?.[1];

    try {
        return new TextDecoder(encoding ?? 'utf-8').decode(data);
    } catch {
        return new TextDecoder('utf-8').decode(data);
    }
}

/** A rewritten document is always UTF-8, whatever it was before. */
function toUtf8Declaration(source: string): string {
    return source.replace(
        /^(<\?xml[^>]*encoding\s*=\s*)["'][^"']+["']/i,
        '$1"utf-8"',
    );
}

function parseDescription(source: string): {
    node: XmlNode;
    start: number;
    end: number;
} {
    const span = elementSpan(source, DESCRIPTION_TAG);
    const node =
        span === null
            ? undefined
            : parseXml(source.slice(span.start, span.end))[0];

    if (span === null || node === undefined) {
        throw new Error('The FB2 document has no description');
    }

    return { node, ...span };
}

/**
 * The <binary> with this id: its span in the source and its text, which is
 * null for a self-closing one. Binaries hold every image of the document,
 * often megabytes in all, so only the one asked for is cut out of the
 * source instead of parsing them all.
 */
function findBinary(
    source: string,
    id: string,
): { start: number; end: number; content: string | null } | null {
    for (const match of source.matchAll(BINARY_OPENING)) {
        const attributes = match[1] ?? '';

        if (ID_ATTRIBUTE.exec(attributes)?.[2] !== id) {
            continue;
        }

        const openingEnd = match.index + match[0].length;

        if (attributes.trimEnd().endsWith('/')) {
            return { start: match.index, end: openingEnd, content: null };
        }

        const closeAt = source.indexOf(BINARY_CLOSING, openingEnd);

        return closeAt === -1
            ? null
            : {
                  start: match.index,
                  end: closeAt + BINARY_CLOSING.length,
                  content: source.slice(openingEnd, closeAt),
              };
    }

    return null;
}

function optionalText(node: XmlNode | null): string | null {
    return node === null ? null : textOf(node);
}

/** First, middle and last name as one name; a nickname when there are none. */
function authorName(author: XmlNode): string {
    const parts = ['first-name', 'middle-name', 'last-name']
        .map((name) => optionalText(firstChildElement(author, name)))
        .filter((part) => part !== null && part !== '');

    return parts.length > 0
        ? parts.join(' ')
        : (optionalText(firstChildElement(author, 'nickname')) ?? '');
}

function rewriteDescription(
    description: XmlNode,
    metadata: FileMetadata,
): XmlNode {
    const indent = indentationOf(childrenOf(description));
    const customNames = new Set(metadata.custom.map((field) => field.name));
    const sections = childrenOf(description).filter(
        (child) =>
            localNameOf(child) !== null &&
            !(
                localNameOf(child) === 'custom-info' &&
                customNames.has(attributeOf(child, 'info-type') ?? '')
            ),
    );

    const rewritten = sections.map((section) => {
        switch (localNameOf(section)) {
            case 'title-info':
                return rewriteTitleInfo(section, metadata);
            case 'publish-info':
                return rewritePublishInfo(section, metadata);
            default:
                return section;
        }
    });

    if (!sections.some((section) => localNameOf(section) === 'publish-info')) {
        const publishInfo = rewritePublishInfo(
            element('publish-info', {}, []),
            metadata,
        );

        if (
            childrenOf(publishInfo).some((child) => localNameOf(child) !== null)
        ) {
            rewritten.push(publishInfo);
        }
    }

    for (const field of metadata.custom) {
        if (field.value !== null) {
            rewritten.push(
                textElement('custom-info', field.value, {
                    'info-type': field.name,
                }),
            );
        }
    }

    return withChildren(
        description,
        indented(ordered(rewritten, DESCRIPTION_ORDER), indent),
    );
}

function rewriteTitleInfo(titleInfo: XmlNode, metadata: FileMetadata): XmlNode {
    const existing = (name: string): XmlNode[] =>
        childElements(titleInfo, name);
    const replaced: Record<string, XmlNode[]> = {
        // FictionBook requires an author and a title; without values of its
        // own the application leaves the file's.
        author:
            metadata.authors.length > 0
                ? metadata.authors.map(authorElement)
                : existing('author'),
        'book-title':
            metadata.title === null
                ? existing('book-title')
                : [textElement('book-title', metadata.title)],
        annotation:
            metadata.description === null
                ? []
                : [annotationElement(metadata.description)],
        keywords:
            metadata.tags.length === 0
                ? []
                : [textElement('keywords', metadata.tags.join(', '))],
        lang:
            metadata.language === null
                ? existing('lang')
                : [textElement('lang', metadata.language)],
        sequence: metadata.series === null ? [] : [sequenceElement(metadata)],
    };

    return rebuild(titleInfo, TITLE_INFO_ORDER, replaced);
}

function rewritePublishInfo(
    publishInfo: XmlNode,
    metadata: FileMetadata,
): XmlNode {
    // The format has room for one publisher element.
    const publisher = joinPublishers(metadata.publisher);
    const replaced: Record<string, XmlNode[]> = {
        publisher:
            publisher === null ? [] : [textElement('publisher', publisher)],
        year:
            metadata.year === null
                ? []
                : [textElement('year', String(metadata.year))],
        isbn:
            metadata.isbn === null ? [] : [textElement('isbn', metadata.isbn)],
    };

    return rebuild(publishInfo, PUBLISH_INFO_ORDER, replaced);
}

/**
 * The element's children in schema order: replaced kinds take the given
 * nodes, other known kinds keep theirs, unknown elements go last.
 */
function rebuild(
    node: XmlNode,
    order: readonly string[],
    replaced: Readonly<Record<string, XmlNode[]>>,
): XmlNode {
    const children: XmlNode[] = [];

    for (const name of order) {
        children.push(...(replaced[name] ?? childElements(node, name)));
    }

    children.push(
        ...childrenOf(node).filter((child) => {
            const name = localNameOf(child);

            return name !== null && !order.includes(name);
        }),
    );

    return withChildren(
        node,
        indented(children, indentationOf(childrenOf(node))),
    );
}

/** Elements sorted by their place in a schema order; the sort is stable. */
function ordered(
    nodes: readonly XmlNode[],
    order: readonly string[],
): XmlNode[] {
    const rank = (node: XmlNode): number => {
        const index = order.indexOf(localNameOf(node) ?? '');

        return index === -1 ? order.length : index;
    };

    return [...nodes].sort((left, right) => rank(left) - rank(right));
}

/** Each element on a line of its own, closed by a line break. */
function indented(nodes: readonly XmlNode[], indent: string): XmlNode[] {
    const lineBreak = indent === '' ? '\n' : indent;

    return [...nodes.flatMap((node) => [text(lineBreak), node]), text('\n')];
}

function authorElement(name: string): XmlNode {
    const parts = name.split(' ');
    const last = parts.pop() ?? name;
    const children: XmlNode[] = [];

    if (parts.length > 0) {
        children.push(textElement('first-name', parts.shift() ?? ''));
    }

    if (parts.length > 0) {
        children.push(textElement('middle-name', parts.join(' ')));
    }

    children.push(textElement('last-name', last));

    return element('author', {}, children);
}

function annotationElement(description: string): XmlNode {
    return element(
        'annotation',
        {},
        description
            .split('\n\n')
            .map((paragraph) => textElement('p', paragraph)),
    );
}

function sequenceElement(metadata: FileMetadata): XmlNode {
    return element(
        'sequence',
        metadata.seriesNumber === null
            ? { name: metadata.series ?? '' }
            : {
                  name: metadata.series ?? '',
                  number: String(metadata.seriesNumber),
              },
        [],
    );
}
