import type { FileMetadata } from './file-metadata';
import { normalizeFileMetadata } from './normalize';
import {
    childElements,
    childrenOf,
    firstChildElement,
    localNameOf,
    parseXml,
    rawAttributeOf,
    rawTextOf,
    tagOf,
    text,
    textOf,
    type XmlNode,
} from './xml-tree';

/** The containers a property with several values, or languages, holds. */
const CONTAINERS: readonly string[] = ['Alt', 'Bag', 'Seq'];

/** How much of an ISO 8601 date and time is the day: 2026-07-19. */
const DAY_LENGTH = 10;

/**
 * The default fields an XMP packet holds. Properties are looked up by the
 * prefixes the XMP specification gives them, which writers keep to. XMP has
 * no property for a series, so it is read from where Calibre writes it.
 */
export function readXmp(xml: string): FileMetadata {
    const descriptions = descriptionsIn(parseXml(xml));
    const items = (property: string): XmlNode[] =>
        descriptions.flatMap((description) => itemsOf(description, property));
    const values = (property: string): string[] => items(property).map(valueOf);
    const first = (property: string): string | null =>
        values(property)[0] ?? null;

    const series = items('calibre:series')[0];
    const seriesIndex =
        series === undefined ? null : firstChildElement(series, 'series_index');
    const subjects = values('dc:subject');

    return normalizeFileMetadata({
        title: first('dc:title'),
        authors: values('dc:creator').flatMap((value) => value.split(/[;&]/)),
        language: first('dc:language'),
        publisher: first('dc:publisher'),
        date:
            first('prism:publicationDate') ??
            publicationDate(first('dc:date'), first('xmp:CreateDate')),
        isbnCandidates: [
            ...values('prism:isbn'),
            ...values('pdfx:isbn'),
            ...values('dc:identifier'),
            ...items('xmp:Identifier').filter(mayBeIsbn).map(valueOf),
        ],
        series: series === undefined ? null : valueOf(series),
        seriesNumber: seriesIndex === null ? null : textOf(seriesIndex),
        description: first('dc:description'),
        tags:
            subjects.length > 0
                ? subjects
                : (first('pdf:Keywords') ?? '').split(/[,;]/),
    });
}

/**
 * The date, unless it is the day the file was made: LibreOffice, for one,
 * writes that here, and it says nothing about when the book came out.
 */
function publicationDate(
    date: string | null,
    fileCreated: string | null,
): string | null {
    const day = date?.trim().slice(0, DAY_LENGTH);

    return day === fileCreated?.trim().slice(0, DAY_LENGTH) ? null : date;
}

/** Every rdf:Description of the packet; a writer may use several. */
function descriptionsIn(nodes: readonly XmlNode[]): XmlNode[] {
    return nodes.flatMap((node) =>
        localNameOf(node) === 'RDF'
            ? childElements(node, 'Description')
            : descriptionsIn(childrenOf(node)),
    );
}

/**
 * The property's items: those of its container, or the property itself when
 * it has a single value. A simple value may also be an attribute.
 */
function itemsOf(description: XmlNode, property: string): XmlNode[] {
    const attribute = rawAttributeOf(description, property);

    if (attribute !== null) {
        return [text(attribute)];
    }

    return childrenOf(description)
        .filter((child) => tagOf(child) === property)
        .flatMap((child) => {
            const container = childrenOf(child).find((node) =>
                CONTAINERS.includes(localNameOf(node) ?? ''),
            );

            return container === undefined
                ? [child]
                : childElements(container, 'li');
        });
}

/** The item's text; an item with qualifiers holds it in an rdf:value. */
function valueOf(item: XmlNode): string {
    return rawTextOf(firstChildElement(item, 'value') ?? item);
}

/** An identifier may name its scheme; one of another scheme is no ISBN. */
function mayBeIsbn(identifier: XmlNode): boolean {
    const scheme = firstChildElement(identifier, 'Scheme');

    return scheme === null || textOf(scheme).toLowerCase() === 'isbn';
}
