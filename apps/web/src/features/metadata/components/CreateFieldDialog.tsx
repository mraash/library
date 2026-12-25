import {
    type CreateMetadataFieldInput,
    type CreateMetadataFieldRequest,
    createMetadataFieldRequestSchema,
    type MetadataField,
    metadataFieldTypeSchema,
} from '@coorpus/rest-contract';
import { zodResolver } from '@hookform/resolvers/zod';
import { Trans, useLingui } from '@lingui/react/macro';
import * as Dialog from '@radix-ui/react-dialog';
import { useQueryClient } from '@tanstack/react-query';
import { type ReactElement, useId } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';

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
import { createMetadataField } from '../metadata.api';
import { METADATA_FIELDS_QUERY_KEY } from '../metadata.queries';
import styles from './FieldDialog.module.css';

interface CreateFieldDialogProps {
    readonly open: boolean;
    readonly onOpenChange: (open: boolean) => void;
    readonly onCreated?: (field: MetadataField) => void;
}

/** Adds a custom field; its type cannot change afterwards. */
export function CreateFieldDialog({
    open,
    onOpenChange,
    onCreated,
}: CreateFieldDialogProps): ReactElement {
    const queryClient = useQueryClient();
    const formId = useId();
    const optionsId = useId();
    const { t } = useLingui();
    const {
        register,
        control,
        handleSubmit,
        reset,
        setError,
        formState: { errors, isSubmitting },
    } = useForm<CreateMetadataFieldInput, unknown, CreateMetadataFieldRequest>({
        resolver: localizedResolver(
            zodResolver(createMetadataFieldRequestSchema),
        ),
        defaultValues: { name: '', type: 'text', options: [] },
    });
    const type = useWatch({ control, name: 'type' });

    const submit = async (
        request: CreateMetadataFieldRequest,
    ): Promise<void> => {
        try {
            const created = await sessionStore.authorizedRequest(
                (accessToken) =>
                    createMetadataField(
                        // Options only belong to a select field.
                        request.type === 'select'
                            ? request
                            : { ...request, options: [] },
                        accessToken,
                    ),
            );

            await queryClient.invalidateQueries({
                queryKey: METADATA_FIELDS_QUERY_KEY,
            });
            reset();
            onOpenChange(false);
            onCreated?.(created);
        } catch (caught: unknown) {
            setError('root', { message: toFormError(caught).message });
        }
    };

    return (
        <Dialog.Root
            open={open}
            onOpenChange={(next) => {
                if (!next) {
                    reset();
                }

                onOpenChange(next);
            }}
        >
            <Dialog.Portal>
                <Dialog.Overlay className={overlayStyles.scrim} />
                <Dialog.Content
                    className={overlayStyles.dialog}
                    aria-describedby={undefined}
                >
                    <Dialog.Title className={overlayStyles.dialogTitle}>
                        <Trans id="fields.add">Add field</Trans>
                    </Dialog.Title>
                    <form
                        id={formId}
                        className={styles.form}
                        noValidate
                        onSubmit={(event) => {
                            // The dialog may sit inside another form.
                            event.stopPropagation();
                            void handleSubmit(submit)(event);
                        }}
                    >
                        <TextField
                            label={t({ id: 'common.name', message: 'Name' })}
                            error={errors.name?.message}
                            {...register('name')}
                        />
                        <Field
                            id={`${formId}-type`}
                            label={t({ id: 'common.type', message: 'Type' })}
                            hint={t({
                                id: 'field.create.typeHint',
                                message: 'The type cannot be changed later.',
                            })}
                        >
                            <Controller
                                control={control}
                                name="type"
                                render={({ field }) => (
                                    <Select
                                        id={`${formId}-type`}
                                        value={field.value}
                                        options={metadataFieldTypeSchema.options.map(
                                            (option) => ({
                                                value: option,
                                                label: fieldTypeName(option),
                                            }),
                                        )}
                                        onChange={field.onChange}
                                    />
                                )}
                            />
                        </Field>
                        {type === 'select' ? (
                            <Field
                                id={optionsId}
                                label={t({
                                    id: 'field.options',
                                    message: 'Options',
                                })}
                                hint={t({
                                    id: 'field.create.optionsHint',
                                    message: 'Press Enter after each option.',
                                })}
                                error={errors.options?.message}
                            >
                                <Controller
                                    control={control}
                                    name="options"
                                    render={({ field }) => (
                                        <ChipInput
                                            id={optionsId}
                                            value={field.value ?? []}
                                            invalid={
                                                errors.options !== undefined
                                            }
                                            onChange={field.onChange}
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
                        <Button
                            type="submit"
                            form={formId}
                            disabled={isSubmitting}
                        >
                            <Trans id="fields.add">Add field</Trans>
                        </Button>
                    </div>
                </Dialog.Content>
            </Dialog.Portal>
        </Dialog.Root>
    );
}
