import {
    authorsSchema,
    type CustomFieldValueChange,
    descriptionSchema,
    type Ebook,
    ebookTitleSchema,
    isbnInputSchema,
    languageSchema,
    LIST_ITEM_MAX_LENGTH,
    type MetadataField,
    publisherSchema,
    seriesNumberSchema,
    seriesSchema,
    tagsSchema,
    type UpdateEbookRequest,
    yearSchema,
} from '@coorpus/rest-contract';
import { zodResolver } from '@hookform/resolvers/zod';
import { Trans, useLingui } from '@lingui/react/macro';
import { type ReactElement, useId, useState } from 'react';
import { type Control, Controller, useForm } from 'react-hook-form';
import { z } from 'zod';

import { classNames } from '../../../lib/class-names';
import { toFormError } from '../../../lib/forms';
import { localizedResolver } from '../../../lib/validation';
import { Button } from '../../../ui/Button';
import { UNAVAILABLE_TITLE } from '../../../ui/button-look';
import { ChipInput } from '../../../ui/ChipInput';
import { Field } from '../../../ui/Field';
import fieldStyles from '../../../ui/Field.module.css';
import { TextField } from '../../../ui/TextField';
import { CreateFieldDialog } from '../../metadata/components/CreateFieldDialog';
import { FieldValueInput } from '../../metadata/components/FieldValueInput';
import { defaultFieldName } from '../../metadata/field-names';
import {
    type DraftValue,
    ebookFieldValue,
    emptyDraft,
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
    publisher: optionalText.pipe(publisherSchema.nullable()),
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
});

type EbookFormInput = z.input<typeof ebookFormSchema>;
type EbookForm = z.output<typeof ebookFormSchema>;

function defaultValues(
    ebook: Ebook,
    fields: readonly MetadataField[],
): EbookFormInput {
    const text = (value: string | number | null): string =>
        value === null ? '' : String(value);

    return {
        title: ebook.title,
        authors: ebook.authors,
        language: text(ebook.language),
        publisher: text(ebook.publisher),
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
    };
}

/** A draft as the form schema holds it: a mutable list, or text. */
function toArrayOrText(draft: DraftValue): string | string[] {
    return typeof draft === 'string' ? draft : [...draft];
}

function customIdOf(field: MetadataField): string {
    return field.key.slice(field.key.indexOf(':') + 1);
}

interface EbookEditFormProps {
    readonly ebook: Ebook;
    /** Lets the Save button in the page header submit this form. */
    readonly formId: string;
    /** The metadata changes, and a new cover when one was chosen. */
    readonly onSubmit: (
        request: UpdateEbookRequest,
        cover: CoverChange | null,
    ) => Promise<void>;
}

/**
 * Edits an e-book's metadata and organization: the default fields, category
 * and status, then the user's custom fields. Variants are drawn as designed,
 * but inert.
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
            formId={formId}
            onSubmit={onSubmit}
        />
    );
}

function LoadedEbookEditForm({
    ebook,
    fields,
    formId,
    onSubmit,
}: EbookEditFormProps & {
    readonly fields: readonly MetadataField[];
}): ReactElement {
    const { t } = useLingui();
    const [addingField, setAddingField] = useState(false);
    const [cover, setCover] = useState<CoverChange | null>(null);
    const organizationFields = useOrganizationFields();
    const customFields = fields.filter((field) => field.isCustom);
    const {
        register,
        control,
        handleSubmit,
        setError,
        formState: { errors },
    } = useForm<EbookFormInput, unknown, EbookForm>({
        resolver: localizedResolver(zodResolver(ebookFormSchema)),
        defaultValues: defaultValues(ebook, fields),
    });

    const submit = async (form: EbookForm): Promise<void> => {
        const { custom, ...defaults } = form;
        const changes: CustomFieldValueChange[] = [];
        let valid = true;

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
            await onSubmit({ ...defaults, customFields: changes }, cover);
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
                <EbookCover ebook={ebook} size="large" preview={cover?.image} />
                <div className={styles.sideButtons}>
                    <ChangeCoverButton ebook={ebook} onChange={setCover} />
                    <Button
                        variant="secondary"
                        leadingIcon="attach_file"
                        fullWidth
                        unavailable
                    >
                        <Trans id="ebook.edit.replaceFile">Replace file</Trans>
                    </Button>
                </div>
                <FileNameField ebook={ebook} />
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
                    <ListField
                        control={control}
                        name="authors"
                        label={defaultFieldName('authors')}
                        error={errors.authors?.message}
                    />
                    {organizationFields.map((field) => (
                        <DraftField key={field.key} label={field.name}>
                            {(id) => (
                                <OrganizationSelect
                                    id={id}
                                    field={field}
                                    {...register(
                                        field.key === 'category'
                                            ? 'categoryId'
                                            : 'statusId',
                                    )}
                                />
                            )}
                        </DraftField>
                    ))}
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
                                            type: 'text',
                                            options: [],
                                        }}
                                        value={field.value}
                                        invalid={errors.language !== undefined}
                                        onChange={field.onChange}
                                    />
                                )}
                            </DraftField>
                        )}
                    />
                    <TextField
                        label={defaultFieldName('publisher')}
                        placeholder={t({
                            id: 'ebook.edit.publisherPlaceholder',
                            message: 'Add publisher',
                        })}
                        error={errors.publisher?.message}
                        {...register('publisher')}
                    />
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
                    <TextField
                        label={defaultFieldName('isbn')}
                        placeholder={t({
                            id: 'ebook.edit.isbnPlaceholder',
                            message: 'Add ISBN',
                        })}
                        error={errors.isbn?.message}
                        {...register('isbn')}
                    />
                    <TextField
                        label={defaultFieldName('series')}
                        placeholder={t({
                            id: 'ebook.edit.seriesPlaceholder',
                            message: 'Add series',
                        })}
                        error={errors.series?.message}
                        {...register('series')}
                    />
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
                    <ListField
                        control={control}
                        name="tags"
                        label={defaultFieldName('tags')}
                        error={errors.tags?.message}
                    />
                    <div className={styles.wide}>
                        <DraftField
                            label={defaultFieldName('description')}
                            error={errors.description?.message}
                        >
                            {(id) => (
                                <textarea
                                    id={id}
                                    className={classNames(
                                        fieldStyles.control,
                                        fieldStyles.textarea,
                                        errors.description !== undefined &&
                                            fieldStyles.controlInvalid,
                                    )}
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
                        <Button
                            variant="ghost"
                            leadingIcon="add"
                            className={styles.addFieldButton}
                            onClick={() => {
                                setAddingField(true);
                            }}
                        >
                            <Trans id="fields.add">Add field</Trans>
                        </Button>
                    </div>
                </div>
                {errors.root?.message === undefined ? null : (
                    <p role="alert" className={styles.formError}>
                        {errors.root.message}
                    </p>
                )}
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
                        <Trans id="ebook.edit.addVariant">Add variant</Trans>
                    </Button>
                </div>
            </div>
            <CreateFieldDialog
                open={addingField}
                onOpenChange={setAddingField}
            />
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
    readonly name: 'authors' | 'tags';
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

    return (
        <div className={styles.wide}>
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
                                maxLength={LIST_ITEM_MAX_LENGTH}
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

/** The file's name without its extension; renaming is not possible yet. */
function FileNameField({ ebook }: { readonly ebook: Ebook }): ReactElement {
    const { t } = useLingui();
    const id = useId();
    const filename = ebook.originalFilename ?? '';
    const dot = filename.lastIndexOf('.');
    const stem = dot > 0 ? filename.slice(0, dot) : filename;
    const extension = dot > 0 ? filename.slice(dot) : '';

    return (
        <div className={classNames(fieldStyles.field, styles.fileName)}>
            <label className={fieldStyles.label} htmlFor={id}>
                <Trans id="ebook.edit.fileName">File name</Trans>
            </label>
            <div
                className={classNames(
                    fieldStyles.control,
                    styles.fileNameControl,
                )}
            >
                <input
                    id={id}
                    className={fieldStyles.bareInput}
                    value={stem}
                    title={t(UNAVAILABLE_TITLE)}
                    disabled
                    readOnly
                />
                <span className={styles.extension}>{extension}</span>
            </div>
            {ebook.fileSizeBytes === null ? null : (
                <span className={styles.fileSize}>
                    {formatFileSize(ebook.fileSizeBytes)}
                </span>
            )}
        </div>
    );
}
