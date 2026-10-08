import {
    type Ebook,
    type UpdateEbookInput,
    type UpdateEbookRequest,
    updateEbookRequestSchema,
} from '@coorpus/rest-contract';
import { zodResolver } from '@hookform/resolvers/zod';
import { type ReactElement, useId } from 'react';
import { useForm } from 'react-hook-form';

import { classNames } from '../../../lib/class-names';
import { toFormError } from '../../../lib/forms';
import { Button } from '../../../ui/Button';
import { UNAVAILABLE_TITLE } from '../../../ui/button-look';
import fieldStyles from '../../../ui/Field.module.css';
import { TextField } from '../../../ui/TextField';
import { formatFileSize } from '../file-size';
import { EbookCover } from './EbookCover';
import { UnavailableSelect } from './EbookDetails';
import styles from './EbookEditForm.module.css';
import layoutStyles from './EbookLayout.module.css';

interface EbookEditFormProps {
    readonly ebook: Ebook;
    /** Lets the Save button in the page header submit this form. */
    readonly formId: string;
    readonly onSubmit: (request: UpdateEbookRequest) => Promise<void>;
}

/**
 * Edits an e-book's metadata. The title is the only field with data behind it
 * so far; the design's other fields are drawn, but inert.
 */
export function EbookEditForm({
    ebook,
    formId,
    onSubmit,
}: EbookEditFormProps): ReactElement {
    const {
        register,
        handleSubmit,
        setError,
        formState: { errors },
    } = useForm<UpdateEbookInput, unknown, UpdateEbookRequest>({
        resolver: zodResolver(updateEbookRequestSchema),
        defaultValues: { title: ebook.title },
    });

    const submit = async (request: UpdateEbookRequest): Promise<void> => {
        try {
            await onSubmit(request);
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
                <EbookCover ebook={ebook} size="large" />
                <div className={styles.sideButtons}>
                    <Button
                        variant="secondary"
                        leadingIcon="image"
                        fullWidth
                        unavailable
                    >
                        Change cover
                    </Button>
                    <Button
                        variant="secondary"
                        leadingIcon="attach_file"
                        fullWidth
                        unavailable
                    >
                        Replace file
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
                            label="Title"
                            className={styles.titleInput}
                            error={errors.title?.message}
                            {...register('title')}
                        />
                    </div>
                    <UnavailableInput label="Authors" placeholder="Add" wide />
                    <UnavailableSelect label="Category" />
                    <UnavailableSelect label="Status" />
                    <UnavailableInput
                        label="Language"
                        placeholder="Add language"
                    />
                    <UnavailableInput
                        label="Publisher"
                        placeholder="Add publisher"
                    />
                    <UnavailableInput label="Year" placeholder="Add year" />
                    <UnavailableInput label="ISBN" placeholder="Add ISBN" />
                    <UnavailableInput label="Tags" placeholder="Add" wide />
                    <UnavailableInput
                        label="Description"
                        placeholder="Add description"
                        wide
                        multiline
                    />
                    <UnavailableSelect label="Course" />
                    <div className={styles.addField}>
                        <Button
                            variant="ghost"
                            leadingIcon="add"
                            className={styles.addFieldButton}
                            unavailable
                        >
                            Add field
                        </Button>
                    </div>
                </div>
                {errors.root?.message === undefined ? null : (
                    <p role="alert" className={styles.formError}>
                        {errors.root.message}
                    </p>
                )}
                <div className={styles.variants}>
                    <h2 className={styles.variantsTitle}>Variants</h2>
                    <Button
                        variant="secondary"
                        size="small"
                        leadingIcon="library_add"
                        unavailable
                    >
                        Add variant
                    </Button>
                </div>
            </div>
        </form>
    );
}

/** The file's name without its extension; renaming is not possible yet. */
function FileNameField({ ebook }: { readonly ebook: Ebook }): ReactElement {
    const id = useId();
    const filename = ebook.originalFilename ?? '';
    const dot = filename.lastIndexOf('.');
    const stem = dot > 0 ? filename.slice(0, dot) : filename;
    const extension = dot > 0 ? filename.slice(dot) : '';

    return (
        <div className={classNames(fieldStyles.field, styles.fileName)}>
            <label className={fieldStyles.label} htmlFor={id}>
                File name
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
                    title={UNAVAILABLE_TITLE}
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

interface UnavailableInputProps {
    readonly label: string;
    readonly placeholder: string;
    readonly wide?: boolean;
    readonly multiline?: boolean;
}

/** A field the e-book has no data for yet, drawn as designed but inert. */
function UnavailableInput({
    label,
    placeholder,
    wide = false,
    multiline = false,
}: UnavailableInputProps): ReactElement {
    const id = useId();

    return (
        <div className={classNames(fieldStyles.field, wide && styles.wide)}>
            <label className={fieldStyles.label} htmlFor={id}>
                {label}
            </label>
            {multiline ? (
                <textarea
                    id={id}
                    className={classNames(
                        fieldStyles.control,
                        fieldStyles.textarea,
                    )}
                    placeholder={placeholder}
                    title={UNAVAILABLE_TITLE}
                    disabled
                />
            ) : (
                <input
                    id={id}
                    className={fieldStyles.control}
                    placeholder={placeholder}
                    title={UNAVAILABLE_TITLE}
                    disabled
                />
            )}
        </div>
    );
}
