import {
    AUTHORS_MAX_ITEMS,
    DEFAULT_METADATA_FIELDS,
    FIELD_NAME_MAX_LENGTH,
    isbnInputSchema,
    languageSchema,
    LIST_ITEM_MAX_LENGTH,
    LIST_MAX_ITEMS,
    LONG_TEXT_MAX_LENGTH,
    seriesNumberSchema,
    SHORT_TEXT_MAX_LENGTH,
    yearSchema,
} from '@coorpus/rest-contract';

import { uniqueItems } from '../list-items';
import type { FileCustomField, FileMetadata } from './file-metadata';

/** Metadata as a format handler finds it: plain strings, maybe invalid. */
export interface RawFileMetadata {
    readonly title?: string | null;
    readonly authors?: readonly string[];
    readonly language?: string | null;
    readonly publisher?: readonly string[];
    /** Any date that starts with the year. */
    readonly date?: string | null;
    /** Every identifier that may be an ISBN; the first valid one wins. */
    readonly isbnCandidates?: readonly string[];
    readonly series?: string | null;
    readonly seriesNumber?: string | null;
    readonly description?: string | null;
    readonly tags?: readonly string[];
    readonly custom?: readonly { name: string; value: string }[];
}

const DEFAULT_FIELD_NAMES = new Set(
    DEFAULT_METADATA_FIELDS.map((field) => field.name.toLowerCase()),
);

/** Turns what a file holds into values the application accepts. */
export function normalizeFileMetadata(raw: RawFileMetadata): FileMetadata {
    return {
        title: cleanLine(raw.title, SHORT_TEXT_MAX_LENGTH),
        authors: cleanList(
            raw.authors,
            AUTHORS_MAX_ITEMS,
            LIST_ITEM_MAX_LENGTH,
        ),
        language: normalizeLanguage(raw.language),
        publisher: cleanList(
            raw.publisher,
            LIST_MAX_ITEMS,
            SHORT_TEXT_MAX_LENGTH,
        ),
        year: normalizeYear(raw.date),
        isbn: normalizeIsbn(raw.isbnCandidates ?? []),
        series: cleanLine(raw.series, SHORT_TEXT_MAX_LENGTH),
        seriesNumber: normalizeSeriesNumber(raw.seriesNumber),
        description: cleanParagraphs(raw.description, LONG_TEXT_MAX_LENGTH),
        tags: cleanList(raw.tags, LIST_MAX_ITEMS, LIST_ITEM_MAX_LENGTH),
        custom: normalizeCustom(raw.custom ?? []),
    };
}

/** Any language tag or code the file has, as an ISO 639 code. */
export function normalizeLanguage(
    raw: string | null | undefined,
): string | null {
    if (raw === null || raw === undefined) {
        return null;
    }

    try {
        const code = new Intl.Locale(raw.trim().replace(/_/g, '-')).language;

        return languageSchema.safeParse(code).success ? code : null;
    } catch {
        return null;
    }
}

function normalizeYear(raw: string | null | undefined): number | null {
    const match = /^\s*(-?\d{1,4})(?!\d)/.exec(raw ?? '');

    if (match?.[1] === undefined) {
        return null;
    }

    const year = Number.parseInt(match[1], 10);

    return yearSchema.safeParse(year).success ? year : null;
}

function normalizeIsbn(candidates: readonly string[]): string | null {
    for (const candidate of candidates) {
        const stripped = candidate.trim().replace(/^(urn:)?isbn:?/i, '');
        const result = isbnInputSchema.safeParse(stripped);

        if (result.success) {
            return result.data;
        }
    }

    return null;
}

function normalizeSeriesNumber(raw: string | null | undefined): number | null {
    if (raw === null || raw === undefined || raw.trim() === '') {
        return null;
    }

    const value = Number(raw.trim());

    return seriesNumberSchema.safeParse(value).success && Number.isFinite(value)
        ? value
        : null;
}

function normalizeCustom(
    fields: readonly { name: string; value: string }[],
): FileCustomField[] {
    const seen = new Set<string>();
    const normalized: FileCustomField[] = [];

    for (const field of fields) {
        const name = cleanLine(field.name, FIELD_NAME_MAX_LENGTH);
        const value = cleanParagraphs(field.value, LONG_TEXT_MAX_LENGTH);

        if (name === null || value === null) {
            continue;
        }

        const key = name.toLowerCase();

        if (DEFAULT_FIELD_NAMES.has(key) || seen.has(key)) {
            continue;
        }

        seen.add(key);
        normalized.push({ name, value });
    }

    return normalized;
}

/** One line of text: whitespace collapsed, cut to the limit, empty is null. */
export function cleanLine(
    raw: string | null | undefined,
    maxLength: number,
): string | null {
    const value = (raw ?? '').replace(/\s+/g, ' ').trim();

    return value === '' ? null : value.slice(0, maxLength).trim();
}

/** Text that keeps its paragraph breaks. */
function cleanParagraphs(
    raw: string | null | undefined,
    maxLength: number,
): string | null {
    const value = (raw ?? '')
        .split(/\n\s*\n/)
        .map((paragraph) => paragraph.replace(/\s+/g, ' ').trim())
        .filter((paragraph) => paragraph !== '')
        .join('\n\n');

    return value === '' ? null : value.slice(0, maxLength).trim();
}

function cleanList(
    raw: readonly string[] | undefined,
    maxItems: number,
    maxItemLength: number,
): string[] {
    const items = (raw ?? [])
        .map((item) => cleanLine(item, maxItemLength))
        .filter((item) => item !== null);

    return uniqueItems(items).slice(0, maxItems);
}

/** A description written as HTML (EPUB allows it), as plain paragraphs. */
export function htmlToText(html: string): string {
    return html
        .replace(/<\s*br\s*\/?>/gi, '\n')
        .replace(/<\/\s*(p|div|li|h[1-6])\s*>/gi, '\n\n')
        .replace(/<[^>]*>/g, '')
        .replace(/&nbsp;/g, ' ')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&#39;|&apos;/g, "'")
        .replace(/&amp;/g, '&');
}

/** Plain paragraphs as HTML, escaped, for formats that hold HTML. */
export function paragraphsToHtml(text: string): string {
    return text
        .split('\n\n')
        .map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`)
        .join('');
}

function escapeHtml(text: string): string {
    return text
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}
