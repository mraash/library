import {
    type MetadataField,
    metadataFieldNameSchema,
    selectOptionsSchema,
} from '@coorpus/rest-contract';
import { zodResolver } from '@hookform/resolvers/zod';
import { Trans, useLingui } from '@lingui/react/macro';
import * as Dialog from '@radix-ui/react-dialog';
import { useQueryClient } from '@tanstack/react-query';
import { type ReactElement, useId } from 'react';
import { Controller, useForm } from 'react-hook-form';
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
import { METADATA_FIELDS_QUERY_KEY } from '../metadata.queries';
import styles from './FieldDialog.module.css';

const visibilitySchema = z.enum(['global', 'local']);

const editFieldFormSchema = z.object({
    name: metadataFieldNameSchema,
    visibility: visibilitySchema,
    options: selectOptionsSchema,
});

type EditFieldForm = z.infer<typeof editFieldFormSchema>;

interface EditFieldDialogProps {
    readonly field: MetadataField | null;
    readonly onClose: () => void;
}

/**
 * Renames a custom field, makes it global or local and, for a select field,
 * changes its options.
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
            visibility: field.isGlobal ? 'global' : 'local',
            options: field.options,
        },
    });

    const submit = async (form: EditFieldForm): Promise<void> => {
        try {
            await sessionStore.authorizedRequest((accessToken) =>
                updateMetadataField(
                    field.key,
                    {
                        name: form.name,
                        isGlobal: form.visibility === 'global',
                        ...(field.type === 'select'
                            ? { options: form.options }
                            : {}),
                    },
                    accessToken,
                ),
            );
            await Promise.all([
                queryClient.invalidateQueries({
                    queryKey: METADATA_FIELDS_QUERY_KEY,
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
                <TextField
                    label={t({ id: 'common.name', message: 'Name' })}
                    error={errors.name?.message}
                    {...register('name')}
                />
                <TextField
                    label={t({ id: 'common.type', message: 'Type' })}
                    value={fieldTypeName(field.type)}
                    disabled
                    readOnly
                />
                <Field
                    id={visibilityId}
                    label={t({
                        id: 'field.visibility',
                        message: 'Visibility',
                    })}
                    hint={t({
                        id: 'field.visibility.hint',
                        message:
                            'A field can be shown in all books, or only in those where it has a value.',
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
                {field.type === 'select' ? (
                    <Field
                        id={optionsId}
                        label={t({ id: 'field.options', message: 'Options' })}
                        hint={t({
                            id: 'field.edit.optionsHint',
                            message:
                                'An option still chosen on a book cannot be removed.',
                        })}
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
