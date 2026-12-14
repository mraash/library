import {
    type AttachFileChoices,
    type CoverPlacement,
    type CoverSource,
    DEFAULT_METADATA_FIELDS,
    type DefaultMetadataFieldKey,
    type Ebook,
    type FileMetadataPreview,
    type MetadataField,
} from '@coorpus/rest-contract';

import { defaultFieldName } from '../metadata/field-names';
import {
    ebookFieldValue,
    type FieldValue,
    formatFieldValue,
} from '../metadata/field-values';

/** Where a field's value comes from when the file is attached. */
export type ValueSource = 'saved' | 'file';

/** The field a row chooses the value of. */
export type ChoiceTarget =
    | { readonly kind: 'default'; readonly key: DefaultMetadataFieldKey }
    /** A field of the file, by the name the file gives it. */
    | { readonly kind: 'custom'; readonly name: string };

/** A field whose saved value and file value differ, as the dialog shows it. */
export interface ValueChoice {
    /** Unique among the rows; also the key the row's choice is kept under. */
    readonly id: string;
    readonly target: ChoiceTarget;
    readonly label: string;
    /** The saved value as text; null when the e-book has none. */
    readonly saved: string | null;
    /** The file's value as text. */
    readonly file: string;
}

/** What the user chose in the dialog, before it is sent. */
export interface AttachSelection {
    /** By row id. */
    readonly values: Readonly<Record<string, ValueSource>>;
    readonly cover: CoverSource;
    readonly coverPlacement: CoverPlacement;
}

/**
 * The fields to choose for: those the file has a value in that differs
 * from the saved one. Default fields come first, in their usual order; then
 * the file's own fields, each shown against the user's field of the same
 * name, ignoring case. A field the file has no value in keeps the saved
 * value, so it is not asked about.
 */
export function valueChoices(
    ebook: Ebook,
    preview: FileMetadataPreview,
    fields: readonly MetadataField[],
): ValueChoice[] {
    const defaults = DEFAULT_METADATA_FIELDS.flatMap((field): ValueChoice[] => {
        const fileValue = nonEmpty(preview[field.key]);
        const savedValue = ebookFieldValue(ebook, field.key);

        if (fileValue === null || sameValue(savedValue, fileValue)) {
            return [];
        }

        return [
            {
                id: field.key,
                target: { kind: 'default', key: field.key },
                label: defaultFieldName(field.key),
                saved:
                    savedValue === null
                        ? null
                        : formatFieldValue(field, savedValue),
                file: formatFieldValue(field, fileValue),
            },
        ];
    });

    const customs = preview.customFields.flatMap((fileField): ValueChoice[] => {
        const field = fields.find(
            (candidate) =>
                candidate.isCustom &&
                candidate.name.toLowerCase() === fileField.name.toLowerCase(),
        );
        const savedValue =
            field === undefined ? null : ebookFieldValue(ebook, field.key);
        const saved =
            field === undefined || savedValue === null
                ? null
                : formatFieldValue(field, savedValue);

        if (saved === fileField.value) {
            return [];
        }

        return [
            {
                id: `custom:${fileField.name}`,
                target: { kind: 'custom', name: fileField.name },
                label: field?.name ?? fileField.name,
                saved,
                file: fileField.value,
            },
        ];
    });

    return [...defaults, ...customs];
}

/** Whether both the e-book and the file have a cover to choose between. */
export function asksForCover(
    ebook: Ebook,
    preview: FileMetadataPreview,
): boolean {
    return ebook.hasCover && preview.cover !== null;
}

/**
 * Whether the saved cover may go into the file, where a PDF asks how: as a
 * page added before the first, or in place of the first page.
 */
export function asksForPlacement(
    ebook: Ebook,
    preview: FileMetadataPreview,
    cover: CoverSource,
): boolean {
    return (
        preview.format === 'pdf' &&
        ebook.hasCover &&
        (preview.cover === null || cover === 'saved')
    );
}

/**
 * As the design has it: the saved value where there is one, the file's
 * where there is not. The saved cover is kept, as a page added to a PDF,
 * so nothing of the file is lost.
 */
export function initialSelection(
    choices: readonly ValueChoice[],
): AttachSelection {
    return {
        values: Object.fromEntries(
            choices.map((choice) => [
                choice.id,
                choice.saved === null ? 'file' : 'saved',
            ]),
        ),
        cover: 'saved',
        coverPlacement: 'add',
    };
}

/** Every row, and the cover when it is asked about, from the one source. */
export function selectAll(
    selection: AttachSelection,
    choices: readonly ValueChoice[],
    source: ValueSource,
): AttachSelection {
    return {
        ...selection,
        values: Object.fromEntries(
            choices.map((choice) => [choice.id, source]),
        ),
        cover: source,
    };
}

/** Whether every row, and the cover when asked about, takes the source. */
export function allFrom(
    selection: AttachSelection,
    choices: readonly ValueChoice[],
    coverAsked: boolean,
    source: ValueSource,
): boolean {
    const rowCount = choices.length + (coverAsked ? 1 : 0);

    return (
        rowCount > 0 &&
        choices.every((choice) => selection.values[choice.id] === source) &&
        (!coverAsked || selection.cover === source)
    );
}

/** The request: only the rows that take the file's value are listed. */
export function toAttachChoices(
    selection: AttachSelection,
    choices: readonly ValueChoice[],
): AttachFileChoices {
    const fromFile = choices.filter(
        (choice) => selection.values[choice.id] === 'file',
    );

    return {
        defaultFields: fromFile.flatMap((choice) =>
            choice.target.kind === 'default' ? [choice.target.key] : [],
        ),
        customFields: fromFile.flatMap((choice) =>
            choice.target.kind === 'custom' ? [choice.target.name] : [],
        ),
        cover: selection.cover,
        coverPlacement: selection.coverPlacement,
    };
}

/** The image a data URL holds, so it shows as any other cover does. */
export function dataUrlToBlob(dataUrl: string): Blob {
    const comma = dataUrl.indexOf(',');
    const header = dataUrl.slice(0, comma);
    const mediaType = header.slice('data:'.length, header.indexOf(';'));
    const binary = atob(dataUrl.slice(comma + 1));
    const bytes = new Uint8Array(binary.length);

    for (let index = 0; index < binary.length; index += 1) {
        bytes[index] = binary.charCodeAt(index);
    }

    return new Blob([bytes], { type: mediaType });
}

/** Null for no value, as an empty list is. */
function nonEmpty(value: FieldValue | null): FieldValue | null {
    return typeof value === 'object' && value?.length === 0 ? null : value;
}

function sameValue(saved: FieldValue | null, file: FieldValue): boolean {
    if (typeof saved === 'object' && saved !== null) {
        return (
            typeof file === 'object' &&
            saved.length === file.length &&
            saved.every((item, index) => item === file[index])
        );
    }

    return saved === file;
}
