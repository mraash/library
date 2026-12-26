import {
    canHaveAliases,
    fieldItemSchema,
    type MetadataField,
    type MetadataFieldKey,
    type MetadataFieldValue,
    SHORT_TEXT_MAX_LENGTH,
    VALUE_TAKEN_MESSAGE,
    valueAliasesSchema,
} from '@coorpus/rest-contract';
import { zodResolver } from '@hookform/resolvers/zod';
import { Trans, useLingui } from '@lingui/react/macro';
import * as Dialog from '@radix-ui/react-dialog';
import { useQueryClient } from '@tanstack/react-query';
import { type ReactElement, useId, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';

import { ApiError } from '../../../lib/api';
import { toFormError } from '../../../lib/forms';
import { localizedResolver } from '../../../lib/validation';
import { Button } from '../../../ui/Button';
import { ChipInput } from '../../../ui/ChipInput';
import { Field } from '../../../ui/Field';
import overlayStyles from '../../../ui/Overlay.module.css';
import { TextField } from '../../../ui/TextField';
import { sessionStore } from '../../auth/session.store';
import { replaceFieldValue } from '../metadata.api';
import { METADATA_FIELDS_QUERY_KEY } from '../metadata.queries';
import { ConfirmMergeDialog } from './ConfirmMergeDialog';
import styles from './FieldDialog.module.css';

function editValueFormSchema(key: MetadataFieldKey): z.ZodObject<{
    value: ReturnType<typeof fieldItemSchema>;
    aliases: typeof valueAliasesSchema;
}> {
    return z.object({
        value: fieldItemSchema(key),
        aliases: valueAliasesSchema,
    });
}

type EditValueFormValues = z.infer<ReturnType<typeof editValueFormSchema>>;

interface EditValueDialogProps {
    readonly field: MetadataField;
    /** The value being edited; null while the dialog is closed. */
    readonly item: MetadataFieldValue | null;
    readonly onClose: () => void;
}

/** Edits one value of a select or list field, and its aliases, if any. */
export function EditValueDialog({
    field,
    item,
    onClose,
}: EditValueDialogProps): ReactElement {
    return (
        <Dialog.Root
            open={item !== null}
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
                        <Trans id="field.value.edit">Edit value</Trans>
                    </Dialog.Title>
                    {item === null ? null : (
                        <EditValueForm
                            field={field}
                            item={item}
                            onDone={onClose}
                        />
                    )}
                </Dialog.Content>
            </Dialog.Portal>
        </Dialog.Root>
    );
}

function EditValueForm({
    field,
    item,
    onDone,
}: {
    readonly field: MetadataField;
    readonly item: MetadataFieldValue;
    readonly onDone: () => void;
}): ReactElement {
    const queryClient = useQueryClient();
    const formId = useId();
    const aliasesId = useId();
    const { t } = useLingui();
    const value = String(item.value);
    const {
        control,
        register,
        handleSubmit,
        setError,
        formState: { errors, isSubmitting },
    } = useForm<EditValueFormValues>({
        resolver: localizedResolver(
            zodResolver(editValueFormSchema(field.key)),
        ),
        defaultValues: { value, aliases: item.aliases },
    });

    /** The taken name the user is asked to merge with; null while not. */
    const [mergedName, setMergedName] = useState<string | null>(null);

    const save = async (
        form: EditValueFormValues,
        merge: boolean,
    ): Promise<void> => {
        try {
            await sessionStore.authorizedRequest((accessToken) =>
                replaceFieldValue(
                    field.key,
                    {
                        value,
                        newValue: form.value,
                        aliases: form.aliases,
                        merge,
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
            if (
                caught instanceof ApiError &&
                caught.message === VALUE_TAKEN_MESSAGE
            ) {
                setMergedName(form.value);

                return;
            }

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
                    void handleSubmit((form) => save(form, false))(event);
                }}
            >
                <TextField
                    label={t({ id: 'common.value', message: 'Value' })}
                    error={errors.value?.message}
                    {...register('value')}
                />
                {canHaveAliases(field.key, field.type) ? (
                    <Field
                        id={aliasesId}
                        label={t({ id: 'field.aliases', message: 'Aliases' })}
                        error={errors.aliases?.message}
                    >
                        <Controller
                            control={control}
                            name="aliases"
                            render={({ field: aliases }) => (
                                <ChipInput
                                    id={aliasesId}
                                    placeholder={t({
                                        id: 'common.add',
                                        message: 'Add',
                                    })}
                                    maxLength={SHORT_TEXT_MAX_LENGTH}
                                    // A name may be written "Surname, N."
                                    commaAdds={false}
                                    value={aliases.value}
                                    invalid={errors.aliases !== undefined}
                                    onChange={aliases.onChange}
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
            <ConfirmMergeDialog
                value={value}
                newValue={mergedName}
                onClose={() => {
                    setMergedName(null);
                }}
                onConfirm={() => {
                    void handleSubmit((form) => save(form, true))();
                }}
            />
        </>
    );
}
