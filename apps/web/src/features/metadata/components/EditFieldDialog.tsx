import {
    type MetadataField,
    metadataFieldNameSchema,
    metadataFieldTypeSchema,
    selectOptionsSchema,
    type UpdateMetadataFieldRequest,
} from '@coorpus/rest-contract';
import { zodResolver } from '@hookform/resolvers/zod';
import { Trans, useLingui } from '@lingui/react/macro';
import * as Dialog from '@radix-ui/react-dialog';
import { useQueryClient } from '@tanstack/react-query';
import { type ReactElement, useId } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';

import { toFormError } from '../../../lib/forms';
import { localizedResolver } from '../../../lib/validation';
import { Button } from '../../../ui/Button';
import { ChipInput } from '../../../ui/ChipInput';
import { Field } from '../../../ui/Field';
import overlayStyles from '../../../ui/Overlay.module.css';
import { Select } from '../../../ui/Select';
import { TextField } from '../../../ui/TextField';
import { sessionStore } from '../../auth/session.store';
import { fieldTypeName } from '../field-values';
import { updateMetadataField } from '../metadata.api';
import {
    METADATA_FIELDS_QUERY_KEY,
    PINNED_FIELDS_QUERY_KEY,
} from '../metadata.queries';
import styles from './FieldDialog.module.css';

const visibilitySchema = z.enum(['global', 'local']);

const editFieldFormSchema = z.object({
    name: metadataFieldNameSchema,
    type: metadataFieldTypeSchema,
    visibility: visibilitySchema,
    options: selectOptionsSchema,
});

type EditFieldForm = z.infer<typeof editFieldFormSchema>;

interface EditFieldDialogProps {
    readonly field: MetadataField | null;
    readonly onClose: () => void;
}

/**
 * Makes a field global or local. A custom field is also renamed here, given
 * another type and, as a select field, other options.
 */
export function EditFieldDialog({
    field,
    onClose,
}: EditFieldDialogProps): ReactElement {
    return (
        <Dialog.Root
            open={field !== null}
            onOpenChange={(next) => {
                if (!next) {
                    onClose();
                }
            }}
        >
            <Dialog.Portal>
                <Dialog.Overlay className={overlayStyles.scrim} />
                <Dialog.Content
                    className={overlayStyles.dialog}
                    aria-describedby={undefined}
                >
                    <Dialog.Title className={overlayStyles.dialogTitle}>
                        <Trans id="fields.edit">Edit field</Trans>
                    </Dialog.Title>
                    {field === null ? null : (
                        <EditFieldForm field={field} onDone={onClose} />
                    )}
                </Dialog.Content>
            </Dialog.Portal>
        </Dialog.Root>
    );
}

function EditFieldForm({
    field,
    onDone,
}: {
    readonly field: MetadataField;
    readonly onDone: () => void;
}): ReactElement {
    const queryClient = useQueryClient();
    const formId = useId();
    const optionsId = useId();
    const typeId = useId();
    const visibilityId = useId();
    const { t } = useLingui();
    const {
        register,
        control,
        handleSubmit,
        setError,
        formState: { errors, isSubmitting },
    } = useForm<EditFieldForm>({
        resolver: localizedResolver(zodResolver(editFieldFormSchema)),
        defaultValues: {
            name: field.name,
            type: field.type,
            visibility: field.isGlobal ? 'global' : 'local',
            // The options of a default field are its own.
            options: field.isCustom ? field.options : [],
        },
    });
    const type = useWatch({ control, name: 'type' });

    const submit = async (form: EditFieldForm): Promise<void> => {
        try {
            await sessionStore.authorizedRequest((accessToken) =>
                updateMetadataField(
                    field.key,
                    {
                        isGlobal: form.visibility === 'global',
                        ...(field.isCustom
                            ? customFieldChange(field, form)
                            : {}),
                    },
                    accessToken,
                ),
            );
            await Promise.all([
                queryClient.invalidateQueries({
                    queryKey: METADATA_FIELDS_QUERY_KEY,
                }),
                // A field that becomes a long text is no longer pinned.
                queryClient.invalidateQueries({
                    queryKey: PINNED_FIELDS_QUERY_KEY,
                }),
                queryClient.invalidateQueries({ queryKey: ['ebooks'] }),
            ]);
            onDone();
        } catch (caught: unknown) {
            setError('root', { message: toFormError(caught).message });
        }
    };

    return (
        <>
            <form
                id={formId}
                className={styles.form}
                noValidate
                onSubmit={(event) => {
                    void handleSubmit(submit)(event);
                }}
            >
                {field.isCustom ? (
                    <TextField
                        label={t({ id: 'common.name', message: 'Name' })}
                        error={errors.name?.message}
                        {...register('name')}
                    />
                ) : (
                    <TextField
                        label={t({ id: 'common.name', message: 'Name' })}
                        value={field.name}
                        disabled
                        readOnly
                    />
                )}
                {field.isCustom ? (
                    <Field
                        id={typeId}
                        label={t({ id: 'common.type', message: 'Type' })}
                    >
                        <Controller
                            control={control}
                            name="type"
                            render={({ field: typeField }) => (
                                <Select
                                    id={typeId}
                                    value={typeField.value}
                                    options={metadataFieldTypeSchema.options.map(
                                        (option) => ({
                                            value: option,
                                            label: fieldTypeName(option),
                                        }),
                                    )}
                                    onChange={typeField.onChange}
                                />
                            )}
                        />
                    </Field>
                ) : (
                    <TextField
                        label={t({ id: 'common.type', message: 'Type' })}
                        value={fieldTypeName(field.type)}
                        disabled
                        readOnly
                    />
                )}
                <Field
                    id={visibilityId}
                    label={t({
                        id: 'field.visibility',
                        message: 'Visibility',
                    })}
                >
                    <Controller
                        control={control}
                        name="visibility"
                        render={({ field: visibility }) => (
                            <Select
                                id={visibilityId}
                                value={visibility.value}
                                options={[
                                    {
                                        value: 'global',
                                        label: t({
                                            id: 'field.visibility.global',
                                            message: 'In all books',
                                        }),
                                    },
                                    {
                                        value: 'local',
                                        label: t({
                                            id: 'field.visibility.local',
                                            message: 'Only where filled in',
                                        }),
                                    },
                                ]}
                                onChange={visibility.onChange}
                            />
                        )}
                    />
                </Field>
                {field.isCustom && type === 'select' ? (
                    <Field
                        id={optionsId}
                        label={t({ id: 'field.options', message: 'Options' })}
                        error={errors.options?.message}
                    >
                        <Controller
                            control={control}
                            name="options"
                            render={({ field: options }) => (
                                <ChipInput
                                    id={optionsId}
                                    value={options.value}
                                    invalid={errors.options !== undefined}
                                    onChange={options.onChange}
                                />
                            )}
                        />
                    </Field>
                ) : null}
                {errors.root?.message === undefined ? null : (
                    <p role="alert" className={styles.error}>
                        {errors.root.message}
                    </p>
                )}
            </form>
            <div className={overlayStyles.dialogFooter}>
                <Dialog.Close asChild>
                    <Button variant="secondary">
                        <Trans id="common.cancel">Cancel</Trans>
                    </Button>
                </Dialog.Close>
                <Button type="submit" form={formId} disabled={isSubmitting}>
                    <Trans id="common.save">Save</Trans>
                </Button>
            </div>
        </>
    );
}

/**
 * What changes only on a custom field. A field becoming a select one takes its
 * values as options, so none need to be given.
 */
function customFieldChange(
    field: MetadataField,
    form: EditFieldForm,
): UpdateMetadataFieldRequest {
    const givesOptions =
        form.type === 'select' &&
        (field.type === 'select' || form.options.length > 0);

    return {
        name: form.name,
        type: form.type,
        ...(givesOptions ? { options: form.options } : {}),
    };
}
