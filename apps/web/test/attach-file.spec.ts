import type {
    Ebook,
    FileMetadataPreview,
    MetadataField,
} from '@coorpus/rest-contract';
import { i18n } from '@lingui/core';
import { beforeAll, describe, expect, it } from 'vitest';

import {
    allFrom,
    asksForCover,
    asksForPlacement,
    dataUrlToBlob,
    initialSelection,
    selectAll,
    toAttachChoices,
    valueChoices,
} from '../src/features/ebook/attach-file';

const COURSE_ID = '6f1d2c3b-4a5e-4f60-8a7b-9c0d1e2f3a4b';
const EDITION_ID = '0a1b2c3d-4e5f-4061-8273-94a5b6c7d8e9';

const COURSE_FIELD: MetadataField = {
    key: `custom:${COURSE_ID}`,
    name: 'Course',
    type: 'text',
    options: [],
    isCustom: true,
    isGlobal: false,
    state: 'active',
    ebookCount: 1,
};

const EDITION_FIELD: MetadataField = {
    key: `custom:${EDITION_ID}`,
    name: 'Edition',
    type: 'number',
    options: [],
    isCustom: true,
    isGlobal: false,
    state: 'active',
    ebookCount: 1,
};

const EMPTY_EBOOK: Ebook = {
    id: '3c2b1a09-8f7e-4d6c-9b5a-4e3d2c1b0a99',
    slug: 'thinking-fast-and-slow',
    title: 'Thinking, Fast and Slow',
    authors: ['Daniel Kahneman'],
    language: null,
    publisher: [],
    year: null,
    isbn: null,
    series: null,
    seriesNumber: null,
    description: null,
    tags: [],
    customFields: [
        { fieldId: COURSE_ID, type: 'text', value: 'PSY101' },
        { fieldId: EDITION_ID, type: 'number', value: 2 },
    ],
    categoryId: null,
    statusId: null,
    format: null,
    filename: null,
    fileSizeBytes: null,
    hasCover: false,
    coverPageAdded: false,
    createdAt: '2026-12-14T10:00:00.000Z',
    updatedAt: '2026-12-14T10:00:00.000Z',
};

const PREVIEW: FileMetadataPreview = {
    format: 'epub',
    title: 'Thinking Fast and Slow',
    authors: ['Daniel Kahneman'],
    language: null,
    publisher: ['Farrar, Straus and Giroux'],
    year: 2011,
    isbn: null,
    series: null,
    seriesNumber: null,
    description: null,
    tags: [],
    customFields: [
        { name: 'course', value: 'PSY202' },
        { name: 'Edition', value: '2' },
        { name: 'Shelf', value: 'B3' },
    ],
    cover: null,
};

const PNG_DATA_URL = 'data:image/png;base64,iVBORw0KGgo=';

beforeAll(() => {
    // Field names are shown in the active language; English is the source.
    i18n.loadAndActivate({ locale: 'en', messages: {} });
});

describe('valueChoices', () => {
    const choices = (): ReturnType<typeof valueChoices> =>
        valueChoices(EMPTY_EBOOK, PREVIEW, [COURSE_FIELD, EDITION_FIELD]);

    it('asks only about fields whose file value differs', () => {
        expect(choices().map((choice) => choice.id)).toEqual([
            'title',
            'publisher',
            'year',
            'custom:course',
            'custom:Shelf',
        ]);
    });

    it('shows both values as text, and no saved value as null', () => {
        expect(choices()[0]).toMatchObject({
            target: { kind: 'default', key: 'title' },
            saved: 'Thinking, Fast and Slow',
            file: 'Thinking Fast and Slow',
        });
        expect(choices()[2]).toMatchObject({ saved: null, file: '2011' });
    });

    it("matches the file's fields to the user's by name, ignoring case", () => {
        expect(choices()[3]).toMatchObject({
            target: { kind: 'custom', name: 'course' },
            label: 'Course',
            saved: 'PSY101',
            file: 'PSY202',
        });
        expect(choices()[4]).toMatchObject({
            target: { kind: 'custom', name: 'Shelf' },
            label: 'Shelf',
            saved: null,
        });
    });
});

describe('the selection', () => {
    it('starts with the saved value where there is one', () => {
        const choices = valueChoices(EMPTY_EBOOK, PREVIEW, [COURSE_FIELD]);
        const selection = initialSelection(choices);

        expect(selection.values).toEqual({
            title: 'saved',
            publisher: 'file',
            year: 'file',
            'custom:course': 'saved',
            'custom:Shelf': 'file',
            'custom:Edition': 'file',
        });
        expect(selection.cover).toBe('saved');
        expect(selection.coverPlacement).toBe('add');
    });

    it('lists only the fields that take the file value', () => {
        const choices = valueChoices(EMPTY_EBOOK, PREVIEW, [COURSE_FIELD]);

        expect(toAttachChoices(initialSelection(choices), choices)).toEqual({
            defaultFields: ['publisher', 'year'],
            customFields: ['Edition', 'Shelf'],
            cover: 'saved',
            coverPlacement: 'add',
        });
    });

    it('chooses a whole column at once', () => {
        const choices = valueChoices(EMPTY_EBOOK, PREVIEW, [COURSE_FIELD]);
        const fromFile = selectAll(initialSelection(choices), choices, 'file');

        expect(allFrom(fromFile, choices, true, 'file')).toBe(true);
        expect(allFrom(fromFile, choices, true, 'saved')).toBe(false);
        expect(fromFile.cover).toBe('file');
        expect(allFrom(initialSelection(choices), choices, false, 'file')).toBe(
            false,
        );
        expect(allFrom(initialSelection([]), [], false, 'saved')).toBe(false);
    });
});

describe('the cover', () => {
    const covered: Ebook = { ...EMPTY_EBOOK, hasCover: true };
    const pdfWithCover: FileMetadataPreview = {
        ...PREVIEW,
        format: 'pdf',
        cover: PNG_DATA_URL,
    };

    it('is asked about only when both have one', () => {
        expect(asksForCover(covered, pdfWithCover)).toBe(true);
        expect(asksForCover(EMPTY_EBOOK, pdfWithCover)).toBe(false);
        expect(asksForCover(covered, PREVIEW)).toBe(false);
    });

    it('asks how a kept saved cover goes into a PDF', () => {
        expect(asksForPlacement(covered, pdfWithCover, 'saved')).toBe(true);
        expect(asksForPlacement(covered, pdfWithCover, 'file')).toBe(false);
        expect(
            asksForPlacement(covered, { ...pdfWithCover, cover: null }, 'file'),
        ).toBe(true);
        expect(asksForPlacement(EMPTY_EBOOK, pdfWithCover, 'saved')).toBe(
            false,
        );
        expect(asksForPlacement(covered, PREVIEW, 'saved')).toBe(false);
    });

    it('reads a data URL into an image', async () => {
        const blob = dataUrlToBlob(PNG_DATA_URL);

        expect(blob.type).toBe('image/png');
        expect([...new Uint8Array(await blob.arrayBuffer())]).toEqual([
            0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
        ]);
    });
});
