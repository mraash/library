import {
    authorsSchema,
    type CreateEmptyEbookRequest,
    type CustomFieldValueChange,
    type DefaultMetadataFieldKey,
    descriptionSchema,
    type Ebook,
    ebookFilenameStemSchema,
    ebookTitleSchema,
    isbnInputSchema,
    languageSchema,
    LIST_ITEM_MAX_LENGTH,
    type MetadataField,
    publisherSchema,
    seriesNumberSchema,
    seriesSchema,
    SHORT_TEXT_MAX_LENGTH,
    tagsSchema,
    yearSchema,
} from '@coorpus/rest-contract';
import { zodResolver } from '@hookform/resolvers/zod';
import { Trans, useLingui } from '@lingui/react/macro';
import { type ReactElement, useId, useState } from 'react';
import {
    type Control,
    Controller,
    type FieldError,
    useForm,
    type UseFormRegisterReturn,
} from 'react-hook-form';
import { z } from 'zod';

import { classNames } from '../../../lib/class-names';
import { toFormError } from '../../../lib/forms';
import { localizedResolver, localizeMessage } from '../../../lib/validation';
import { Button } from '../../../ui/Button';
import { ChipInput } from '../../../ui/ChipInput';
import { Field } from '../../../ui/Field';
import fieldStyles from '../../../ui/Field.module.css';
import { TextArea } from '../../../ui/TextArea';
import { TextField } from '../../../ui/TextField';
import { FieldValueInput } from '../../metadata/components/FieldValueInput';
import { defaultFieldName } from '../../metadata/field-names';
import {
    type DraftValue,
    ebookFieldValue,
    emptyDraft,
    isFieldShownOn,
    parseDraft,
    toDraft,
} from '../../metadata/field-values';
import { useMetadataFields } from '../../metadata/metadata.queries';
import { OrganizationSelect } from '../../organization/components/OrganizationSelect';
import {
    useCategories,
    useStatuses,
} from '../../organization/organization.queries';
import { useOrganizationFields } from '../../organization/organization-fields';
import { formatFileSize } from '../file-size';
import { AddFieldMenu } from './AddFieldMenu';
import { ChangeCoverButton, type CoverChange } from './ChangeCoverButton';
import { EbookCover } from './EbookCover';
import styles from './EbookEditForm.module.css';
import layoutStyles from './EbookLayout.module.css';

/** Empty text is no value. */
const optionalText = z
    .string()
    .transform((value) => (value.trim() === '' ? null : value.trim()));

/** Empty text is no value; anything else must read as a number. */
const optionalNumber = optionalText.transform((value) =>
    value === null ? null : Number(value),
);

/** What the inputs hold, read into the default fields of an update. */
const ebookFormSchema = z.object({
    title: ebookTitleSchema,
    authors: authorsSchema,
    language: optionalText.pipe(languageSchema.nullable()),
    publisher: publisherSchema,
    year: optionalNumber.pipe(yearSchema.nullable()),
    isbn: optionalText.pipe(isbnInputSchema.nullable()),
    series: optionalText.pipe(seriesSchema.nullable()),
    seriesNumber: optionalNumber.pipe(seriesNumberSchema.nullable()),
    description: z
        .string()
        .transform((value) => (value.trim() === '' ? null : value))
        .pipe(descriptionSchema.nullable()),
    tags: tagsSchema,
    /** An id, or empty for none. */
    categoryId: optionalText,
    statusId: optionalText,
    /** Custom field drafts by field id; read on submit, by each field's type. */
    custom: z.record(
        z.string(),
        // A field added while editing has no draft until it is touched.
        z.union([z.string(), z.array(z.string())]).optional(),
    ),
    /** The file's name without its extension; read on submit, if changed. */
    fileStem: z.string(),
});

type EbookFormInput = z.input<typeof ebookFormSchema>;
type EbookForm = z.output<typeof ebookFormSchema>;

/** A file's name split around the extension of the file's format. */
interface FileNameParts {
    readonly stem: string;
    /** As the name spells it, or the format's own when the name lacks it. */
    readonly extension: string;
}

/**
 * The parts of the e-book's file name; null when no file is attached. The
 * wire format is the extension without its dot.
 */
function fileNameParts(ebook: Ebook): FileNameParts | null {
    if (ebook.format === null || ebook.filename === null) {
        return null;
    }

    const extension = `.${ebook.format}`;
    const split = ebook.filename.length - extension.length;

    return ebook.filename.toLowerCase().endsWith(extension)
        ? {
              stem: ebook.filename.slice(0, split),
              extension: ebook.filename.slice(split),
          }
        : { stem: ebook.filename, extension };
}

/** What a new e-book starts with: its default status, and nothing else. */
function newEbookValues(
    fields: readonly MetadataField[],
    defaultStatusId: string | null,
): EbookFormInput {
    return {
        title: '',
        authors: [],
        language: '',
        publisher: [],
        year: '',
        isbn: '',
        series: '',
        seriesNumber: '',
        description: '',
        tags: [],
        categoryId: '',
        statusId: defaultStatusId ?? '',
        custom: Object.fromEntries(
            fields
                .filter((field) => field.isCustom)
                .map((field) => [
                    customIdOf(field),
                    toArrayOrText(emptyDraft(field.type)),
                ]),
        ),
        fileStem: '',
    };
}

function ebookValues(
    ebook: Ebook,
    fields: readonly MetadataField[],
): EbookFormInput {
    const text = (value: string | number | null): string =>
        value === null ? '' : String(value);

    return {
        title: ebook.title,
        authors: ebook.authors,
        language: text(ebook.language),
        publisher: ebook.publisher,
        year: text(ebook.year),
        isbn: text(ebook.isbn),
        series: text(ebook.series),
        seriesNumber: text(ebook.seriesNumber),
        description: text(ebook.description),
        tags: ebook.tags,
        categoryId: text(ebook.categoryId),
        statusId: text(ebook.statusId),
        custom: Object.fromEntries(
            fields
                .filter((field) => field.isCustom)
                .map((field) => [
                    customIdOf(field),
                    toArrayOrText(
                        toDraft(field.type, ebookFieldValue(ebook, field.key)),
                    ),
                ]),
        ),
        fileStem: fileNameParts(ebook)?.stem ?? '',
    };
}

/** A draft as the form schema holds it: a mutable list, or text. */
function toArrayOrText(draft: DraftValue): string | string[] {
    return typeof draft === 'string' ? draft : [...draft];
}

function customIdOf(field: MetadataField): string {
    return field.key.slice(field.key.indexOf(':') + 1);
}

/** What the form holds once it is checked, ready to be sent. */
export interface EbookFormSubmission {
    /** Every default and custom field, the category and the status. */
    readonly metadata: CreateEmptyEbookRequest;
    /** The file's new name; undefined when it did not change. */
    readonly filename: string | undefined;
    /** A new cover, when one was chosen. */
    readonly cover: CoverChange | null;
}

/** A new e-book's cover: an empty frame until an image is chosen. */
const NEW_EBOOK_COVER = {
    id: '',
    title: '',
    format: null,
    hasCover: false,
    coverPageAdded: false,
} as const satisfies Pick<
    Ebook,
    'id' | 'title' | 'format' | 'hasCover' | 'coverPageAdded'
>;

interface EbookEditFormProps {
    /** Null for a new e-book, which is created with no file attached. */
    readonly ebook: Ebook | null;
    /** Lets the Save button in the page header submit this form. */
    readonly formId: string;
    readonly onSubmit: (submission: EbookFormSubmission) => Promise<void>;
}

/**
 * Edits an e-book's metadata and organization, or describes a new e-book:
 * the default fields, category and status, then the custom fields. Of both
 * kinds, the global ones are shown, and the local ones the e-book has a value
 * in or that are added to the form.
 * Variants are drawn as designed, but inert.
 */
export function EbookEditForm({
    ebook,
    formId,
    onSubmit,
}: EbookEditFormProps): ReactElement | null {
    const fields = useMetadataFields();
    const categories = useCategories();
    const statuses = useStatuses();

    // The fields shape the form, and the selects need their options before
    // they take the e-book's values, so it waits for all of them.
    return fields.data === undefined ||
        categories.data === undefined ||
        statuses.data === undefined ? null : (
        <LoadedEbookEditForm
            ebook={ebook}
            fields={fields.data}
            defaultStatusId={statuses.data.defaultStatusId}
            formId={formId}
            onSubmit={onSubmit}
        />
    );
}

function LoadedEbookEditForm({
    ebook,
    fields,
    defaultStatusId,
    formId,
    onSubmit,
}: EbookEditFormProps & {
    readonly fields: readonly MetadataField[];
    readonly defaultStatusId: string | null;
}): ReactElement {
    const { t } = useLingui();
    /** The keys of the local fields added since the form was opened. */
    const [addedKeys, setAddedKeys] = useState<readonly string[]>([]);
    const [cover, setCover] = useState<CoverChange | null>(null);
    const organizationFields = useOrganizationFields();
    // No e-book is saved without a title, so its field is always there.
    const isShown = (field: MetadataField): boolean =>
        field.key === 'title' ||
        isFieldShownOn(field, ebook) ||
        addedKeys.includes(field.key);
    const isDefaultShown = (key: DefaultMetadataFieldKey): boolean =>
        fields.some((field) => field.key === key && isShown(field));
    const languages =
        fields.find((field) => field.key === 'language')?.options ?? [];
    const customFields = fields.filter(
        (field) => field.isCustom && isShown(field),
    );
    const addableFields = fields.filter(
        (field) => field.state === 'active' && !isShown(field),
    );
    const file = ebook === null ? null : fileNameParts(ebook);
    const {
        register,
        control,
        handleSubmit,
        setError,
        formState: { errors },
    } = useForm<EbookFormInput, unknown, EbookForm>({
        resolver: localizedResolver(zodResolver(ebookFormSchema)),
        defaultValues:
            ebook === null
                ? newEbookValues(fields, defaultStatusId)
                : ebookValues(ebook, fields),
    });

    const submit = async (form: EbookForm): Promise<void> => {
        const { custom, fileStem, ...defaults } = form;
        const changes: CustomFieldValueChange[] = [];
        let filename: string | undefined = undefined;
        let valid = true;

        // An unchanged name is not checked, so a name the file came with
        // never stops the rest of the form from saving.
        if (file !== null && fileStem !== file.stem) {
            const parsed = ebookFilenameStemSchema(file.extension).safeParse(
                fileStem,
            );

            if (parsed.success) {
                filename = `${parsed.data}${file.extension}`;
            } else {
                setError('fileStem', {
                    message: localizeMessage(
                        parsed.error.issues[0]?.message ?? '',
                    ),
                });
                valid = false;
            }
        }

        for (const field of customFields) {
            const id = customIdOf(field);
            const parsed = parseDraft(
                field.type,
                custom[id] ?? emptyDraft(field.type),
            );

            if (!parsed.ok) {
                setError(`custom.${id}`, { message: parsed.message });
                valid = false;
                continue;
            }

            // The pair is checked by type on the server; the union only
            // restates what parseDraft produced for this field's type.
            changes.push({
                fieldId: id,
                type: field.type,
                value:
                    parsed.value !== null && typeof parsed.value === 'object'
                        ? [...parsed.value]
                        : parsed.value,
            } as CustomFieldValueChange);
        }

        if (!valid) {
            return;
        }

        try {
            await onSubmit({
                metadata: { ...defaults, customFields: changes },
                filename,
                cover,
            });
        } catch (caught: unknown) {
            setError('root', { message: toFormError(caught).message });
        }
    };

    return (
        <form
            id={formId}
            className={layoutStyles.body}
            noValidate
            onSubmit={(event) => {
                void handleSubmit(submit)(event);
            }}
        >
            <div className={layoutStyles.side}>
                <EbookCover
                    ebook={ebook ?? NEW_EBOOK_COVER}
                    size="large"
                    preview={cover?.image}
                />
                <div className={styles.sideButtons}>
                    <ChangeCoverButton
                        ebook={ebook ?? NEW_EBOOK_COVER}
                        onChange={setCover}
                    />
                    {file === null ? null : (
                        <Button
                            variant="secondary"
                            leadingIcon="attach_file"
                            fullWidth
                            unavailable
                        >
                            <Trans id="ebook.edit.replaceFile">
                                Replace file
                            </Trans>
                        </Button>
                    )}
                </div>
                {file === null ? null : (
                    <FileNameField
                        file={file}
                        fileSizeBytes={ebook?.fileSizeBytes ?? null}
                        error={errors.fileStem}
                        {...register('fileStem')}
                    />
                )}
            </div>
            <div
                className={classNames(layoutStyles.main, layoutStyles.mainWide)}
            >
                <div className={styles.fields}>
                    <div className={styles.wide}>
                        <TextField
                            label={defaultFieldName('title')}
                            className={styles.titleInput}
                            error={errors.title?.message}
                            {...register('title')}
                        />
                    </div>
                    {isDefaultShown('authors') ? (
                        <ListField
                            control={control}
                            name="authors"
                            label={defaultFieldName('authors')}
                            error={errors.authors?.message}
                        />
                    ) : null}
                    {organizationFields.map((organizationField) => (
                        <Controller
                            key={organizationField.key}
                            control={control}
                            name={
                                organizationField.key === 'category'
                                    ? 'categoryId'
                                    : 'statusId'
                            }
                            render={({ field }) => (
                                <DraftField label={organizationField.name}>
                                    {(id) => (
                                        <OrganizationSelect
                                            id={id}
                                            field={organizationField}
                                            value={field.value}
                                            onChange={field.onChange}
                                        />
                                    )}
                                </DraftField>
                            )}
                        />
                    ))}
                    {isDefaultShown('language') ? (
                        <Controller
                            control={control}
                            name="language"
                            render={({ field }) => (
                                <DraftField
                                    label={defaultFieldName('language')}
                                    error={errors.language?.message}
                                >
                                    {(id) => (
                                        <FieldValueInput
                                            id={id}
                                            field={{
                                                key: 'language',
                                                type: 'select',
                                                options: languages,
                                            }}
                                            offersAllLanguages
                                            value={field.value}
                                            invalid={
                                                errors.language !== undefined
                                            }
                                            onChange={field.onChange}
                                        />
                                    )}
                                </DraftField>
                            )}
                        />
                    ) : null}
                    {isDefaultShown('publisher') ? (
                        <ListField
                            control={control}
                            name="publisher"
                            label={defaultFieldName('publisher')}
                            error={errors.publisher?.message}
                        />
                    ) : null}
                    {isDefaultShown('year') ? (
                        <TextField
                            label={defaultFieldName('year')}
                            placeholder={t({
                                id: 'ebook.edit.yearPlaceholder',
                                message: 'Add year',
                            })}
                            inputMode="numeric"
                            error={errors.year?.message}
                            {...register('year')}
                        />
                    ) : null}
                    {isDefaultShown('isbn') ? (
                        <TextField
                            label={defaultFieldName('isbn')}
                            placeholder={t({
                                id: 'ebook.edit.isbnPlaceholder',
                                message: 'Add ISBN',
                            })}
                            error={errors.isbn?.message}
                            {...register('isbn')}
                        />
                    ) : null}
                    {isDefaultShown('series') ? (
                        <TextField
                            label={defaultFieldName('series')}
                            placeholder={t({
                                id: 'ebook.edit.seriesPlaceholder',
                                message: 'Add series',
                            })}
                            error={errors.series?.message}
                            {...register('series')}
                        />
                    ) : null}
                    {isDefaultShown('seriesNumber') ? (
                        <TextField
                            label={t({
                                id: 'ebook.edit.seriesNumber',
                                message: 'Number in series',
                            })}
                            placeholder={t({
                                id: 'ebook.edit.seriesNumberPlaceholder',
                                message: 'Add number',
                            })}
                            inputMode="decimal"
                            error={errors.seriesNumber?.message}
                            {...register('seriesNumber')}
                        />
                    ) : null}
                    {isDefaultShown('tags') ? (
                        <ListField
                            control={control}
                            name="tags"
                            label={defaultFieldName('tags')}
                            error={errors.tags?.message}
                        />
                    ) : null}
                    {isDefaultShown('description') ? (
                        <div className={styles.wide}>
                            <DraftField
                                label={defaultFieldName('description')}
                                error={errors.description?.message}
                            >
                                {(id) => (
                                    <TextArea
                                        id={id}
                                        invalid={
                                            errors.description !== undefined
                                        }
                                        placeholder={t({
                                            id: 'ebook.edit.descriptionPlaceholder',
                                            message: 'Add description',
                                        })}
                                        rows={6}
                                        {...register('description')}
                                    />
                                )}
                            </DraftField>
                        </div>
                    ) : null}
                    {customFields.map((customField) => {
                        const id = customIdOf(customField);

                        return (
                            <div
                                key={customField.key}
                                className={classNames(
                                    (customField.type === 'longText' ||
                                        customField.type === 'list') &&
                                        styles.wide,
                                )}
                            >
                                <Controller
                                    control={control}
                                    name={`custom.${id}`}
                                    render={({ field, fieldState }) => (
                                        <DraftField
                                            label={customField.name}
                                            error={fieldState.error?.message}
                                        >
                                            {(inputId) => (
                                                <FieldValueInput
                                                    id={inputId}
                                                    field={customField}
                                                    value={
                                                        field.value ??
                                                        emptyDraft(
                                                            customField.type,
                                                        )
                                                    }
                                                    invalid={
                                                        fieldState.error !==
                                                        undefined
                                                    }
                                                    onChange={(value) => {
                                                        field.onChange(
                                                            toArrayOrText(
                                                                value,
                                                            ),
                                                        );
                                                    }}
                                                />
                                            )}
                                        </DraftField>
                                    )}
                                />
                            </div>
                        );
                    })}
                    <div className={styles.addField}>
                        <AddFieldMenu
                            fields={addableFields}
                            onAdd={(field) => {
                                setAddedKeys((keys) => [...keys, field.key]);
                            }}
                        />
                    </div>
                </div>
                {errors.root?.message === undefined ? null : (
                    <p role="alert" className={styles.formError}>
                        {errors.root.message}
                    </p>
                )}
                {ebook === null ? null : (
                    <div className={styles.variants}>
                        <h2 className={styles.variantsTitle}>
                            <Trans id="ebook.edit.variants">Variants</Trans>
                        </h2>
                        <Button
                            variant="secondary"
                            size="small"
                            leadingIcon="library_add"
                            unavailable
                        >
                            <Trans id="ebook.edit.addVariant">
                                Add variant
                            </Trans>
                        </Button>
                    </div>
                )}
            </div>
        </form>
    );
}

interface DraftFieldProps {
    readonly label: string;
    readonly error?: string | undefined;
    readonly children: (id: string) => ReactElement;
}

/** A labelled field around any control, which gets the label's id. */
function DraftField({ label, error, children }: DraftFieldProps): ReactElement {
    const id = useId();

    return (
        <Field id={id} label={label} error={error}>
            {children(id)}
        </Field>
    );
}

interface ListFieldProps {
    readonly control: Control<EbookFormInput, unknown, EbookForm>;
    readonly name: 'authors' | 'publisher' | 'tags';
    readonly label: string;
    readonly error?: string | undefined;
}

function ListField({
    control,
    name,
    label,
    error,
}: ListFieldProps): ReactElement {
    const { t } = useLingui();
    // The name of a publisher is longer, and may hold a comma.
    const isPublisher = name === 'publisher';

    return (
        <div className={classNames(!isPublisher && styles.wide)}>
            <Controller
                control={control}
                name={name}
                render={({ field }) => (
                    <DraftField label={label} error={error}>
                        {(id) => (
                            <ChipInput
                                id={id}
                                placeholder={t({
                                    id: 'common.add',
                                    message: 'Add',
                                })}
                                maxLength={
                                    isPublisher
                                        ? SHORT_TEXT_MAX_LENGTH
                                        : LIST_ITEM_MAX_LENGTH
                                }
                                commaAdds={!isPublisher}
                                value={field.value}
                                invalid={error !== undefined}
                                onChange={field.onChange}
                            />
                        )}
                    </DraftField>
                )}
            />
        </div>
    );
}

interface FileNameFieldProps extends UseFormRegisterReturn<'fileStem'> {
    readonly file: FileNameParts;
    readonly fileSizeBytes: number | null;
    readonly error: FieldError | undefined;
}

/** The file's name without its extension, which cannot change. */
function FileNameField({
    file,
    fileSizeBytes,
    error,
    ...input
}: FileNameFieldProps): ReactElement {
    const id = useId();

    return (
        <div className={classNames(fieldStyles.field, styles.fileName)}>
            <label className={fieldStyles.label} htmlFor={id}>
                <Trans id="ebook.edit.fileName">File name</Trans>
            </label>
            <div
                className={classNames(
                    fieldStyles.control,
                    styles.fileNameControl,
                    error !== undefined && fieldStyles.controlInvalid,
                )}
            >
                <input
                    id={id}
                    className={fieldStyles.bareInput}
                    aria-invalid={error !== undefined}
                    {...input}
                />
                <span className={styles.extension}>{file.extension}</span>
            </div>
            {error?.message === undefined ? null : (
                <span className={fieldStyles.error}>{error.message}</span>
            )}
            {fileSizeBytes === null ? null : (
                <span className={styles.fileSize}>
                    {formatFileSize(fileSizeBytes)}
                </span>
            )}
        </div>
    );
}
