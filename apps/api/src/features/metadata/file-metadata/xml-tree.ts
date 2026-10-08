import XMLBuilder from 'fast-xml-builder';
import { XMLParser } from 'fast-xml-parser';

/**
 * XML as an ordered tree, so a document can be read, changed in places and
 * written back with everything else (order, comments, unknown elements)
 * preserved. This is fast-xml-parser's preserveOrder shape.
 */
export type XmlNode = XmlElement | XmlText;

/** An element: its tag maps to its children, ':@' holds its attributes. */
export interface XmlElement {
    readonly [tag: string]: XmlNode[] | XmlAttributes | undefined;
    readonly ':@'?: XmlAttributes;
}

export interface XmlText {
    readonly '#text': string;
}

export type XmlAttributes = Readonly<Record<string, string>>;

const ATTRIBUTE_PREFIX = '@_';
const TEXT_KEY = '#text';
const ATTRIBUTES_KEY = ':@';
const COMMENT_KEY = '#comment';
const CDATA_KEY = '#cdata';

const OPTIONS = {
    preserveOrder: true,
    ignoreAttributes: false,
    attributeNamePrefix: ATTRIBUTE_PREFIX,
    parseTagValue: false,
    parseAttributeValue: false,
    trimValues: false,
    commentPropName: COMMENT_KEY,
    cdataPropName: CDATA_KEY,
} as const;

export function parseXml(xml: string): XmlNode[] {
    // preserveOrder always yields this shape; the library types it as any.
    return new XMLParser(OPTIONS).parse(xml) as XmlNode[];
}

export function buildXml(nodes: readonly XmlNode[]): string {
    return new XMLBuilder({ ...OPTIONS, suppressEmptyNode: true }).build(nodes);
}

function isText(node: XmlNode): node is XmlText {
    return TEXT_KEY in node;
}

/** Whether the node is text made of whitespace only, like indentation. */
export function isWhitespaceText(node: XmlNode | undefined): boolean {
    return node !== undefined && isText(node) && node[TEXT_KEY].trim() === '';
}

/** The element's tag, or null for text, comments and CDATA. */
export function tagOf(node: XmlNode): string | null {
    if (isText(node)) {
        return null;
    }

    const tag = Object.keys(node).find((key) => key !== ATTRIBUTES_KEY);

    return tag === undefined || tag === COMMENT_KEY || tag === CDATA_KEY
        ? null
        : tag;
}

/** The tag without its namespace prefix. */
export function localNameOf(node: XmlNode): string | null {
    const tag = tagOf(node);

    return tag === null ? null : tag.slice(tag.indexOf(':') + 1);
}

export function childrenOf(node: XmlNode): XmlNode[] {
    const tag = tagOf(node);

    return tag === null ? [] : ((node as XmlElement)[tag] as XmlNode[]);
}

/** Child elements with the given local name, whatever their prefix. */
export function childElements(node: XmlNode, localName: string): XmlNode[] {
    return childrenOf(node).filter((child) => localNameOf(child) === localName);
}

export function firstChildElement(
    node: XmlNode,
    localName: string,
): XmlNode | null {
    return childElements(node, localName)[0] ?? null;
}

/** An attribute by local name, whatever its prefix (opf:role is role). */
export function attributeOf(node: XmlNode, localName: string): string | null {
    const attributes = (node as XmlElement)[ATTRIBUTES_KEY] ?? {};

    for (const [key, value] of Object.entries(attributes)) {
        const name = key.slice(ATTRIBUTE_PREFIX.length);

        if (name.slice(name.indexOf(':') + 1) === localName) {
            return value;
        }
    }

    return null;
}

/** All text inside the node, CDATA included, with whitespace collapsed. */
export function textOf(node: XmlNode): string {
    return rawTextOf(node).replace(/\s+/g, ' ').trim();
}

/** All text inside the node, CDATA included, exactly as written. */
export function rawTextOf(node: XmlNode): string {
    if (isText(node)) {
        return node[TEXT_KEY];
    }

    const tag = Object.keys(node).find((key) => key !== ATTRIBUTES_KEY);

    if (tag === undefined || tag === COMMENT_KEY) {
        return '';
    }

    return (node[tag] as XmlNode[]).map(rawTextOf).join('');
}

/** Paragraph-like children separated by blank lines, for descriptions. */
export function paragraphTextOf(node: XmlNode): string {
    const blocks = childrenOf(node)
        .map((child) => textOf(child))
        .filter((text) => text !== '');

    return blocks.join('\n\n');
}

export function element(
    tag: string,
    attributes: Readonly<Record<string, string>>,
    children: readonly XmlNode[],
): XmlNode {
    const prefixed = Object.fromEntries(
        Object.entries(attributes).map(([name, value]) => [
            `${ATTRIBUTE_PREFIX}${name}`,
            value,
        ]),
    );

    return Object.keys(prefixed).length === 0
        ? { [tag]: [...children] }
        : { [tag]: [...children], [ATTRIBUTES_KEY]: prefixed };
}

export function textElement(
    tag: string,
    text: string,
    attributes: Readonly<Record<string, string>> = {},
): XmlNode {
    return element(tag, attributes, [{ [TEXT_KEY]: text }]);
}

/** The same element with other children. */
export function withChildren(
    node: XmlNode,
    children: readonly XmlNode[],
): XmlNode {
    const tag = tagOf(node);

    if (tag === null) {
        throw new Error('Only an element has children');
    }

    const attributes = (node as XmlElement)[ATTRIBUTES_KEY];

    return attributes === undefined
        ? { [tag]: [...children] }
        : { [tag]: [...children], [ATTRIBUTES_KEY]: attributes };
}

/** The element with one attribute added or replaced. */
export function withAttribute(
    node: XmlNode,
    name: string,
    value: string,
): XmlNode {
    const tag = tagOf(node);

    if (tag === null) {
        throw new Error('Only an element has attributes');
    }

    return {
        [tag]: childrenOf(node),
        [ATTRIBUTES_KEY]: {
            ...((node as XmlElement)[ATTRIBUTES_KEY] ?? {}),
            [`${ATTRIBUTE_PREFIX}${name}`]: value,
        },
    };
}

/** The value of an attribute by its full name (with prefix, if any). */
export function rawAttributeOf(node: XmlNode, name: string): string | null {
    return (
        (node as XmlElement)[ATTRIBUTES_KEY]?.[`${ATTRIBUTE_PREFIX}${name}`] ??
        null
    );
}

/** The text before the first child element, to indent added elements alike. */
export function indentationOf(children: readonly XmlNode[]): string {
    const first = children[0];

    if (first === undefined || !isText(first)) {
        return '';
    }

    return first[TEXT_KEY].trim() === '' ? first[TEXT_KEY] : '';
}

export function text(value: string): XmlNode {
    return { [TEXT_KEY]: value };
}

/**
 * The span of the first element with this tag, as offsets into the source.
 * Used to rewrite one small block of a large document (an FB2 description,
 * an OPF metadata block) without parsing everything around it.
 */
export function elementSpan(
    source: string,
    tag: string,
): { start: number; end: number } | null {
    const open = new RegExp(`<${escapeRegExp(tag)}(\\s[^>]*)?>`, 'u');
    const match = open.exec(source);

    if (match === null) {
        return null;
    }

    const closing = `</${tag}>`;
    const closeAt = source.indexOf(closing, match.index);

    if (closeAt === -1) {
        return null;
    }

    return { start: match.index, end: closeAt + closing.length };
}

function escapeRegExp(value: string): string {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
