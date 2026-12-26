import {
    type MetadataField,
    type MetadataFieldValue,
    SHORT_TEXT_MAX_LENGTH,
    valueAliasesSchema,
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
import { TextField } from '../../../ui/TextField';
import { sessionStore } from '../../auth/session.store';
import { replaceValueAliases } from '../metadata.api';
import { METADATA_FIELDS_QUERY_KEY } from '../metadata.queries';
import styles from './FieldDialog.module.css';

const valueAliasesFormSchema = z.object({ aliases: valueAliasesSchema });

type ValueAliasesForm = z.infer<typeof valueAliasesFormSchema>;

interface ValueAliasesDialogProps {
    readonly field: MetadataField;
    /** The value whose aliases are edited; null while the dialog is closed. */
    readonly item: MetadataFieldValue | null;
    readonly onClose: () => void;
}

/** Edits the aliases of one value of a select or list field. */
export function ValueAliasesDialog({
    field,
    item,
    onClose,
}: ValueAliasesDialogProps): ReactElement {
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
                        <Trans id="field.aliases.edit">Edit aliases</Trans>
                    </Dialog.Title>
                    {item === null ? null : (
                        <ValueAliasesForm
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

function ValueAliasesForm({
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
        handleSubmit,
        setError,
        formState: { errors, isSubmitting },
    } = useForm<ValueAliasesForm>({
        resolver: localizedResolver(zodResolver(valueAliasesFormSchema)),
        defaultValues: { aliases: item.aliases },
    });

    const submit = async ({ aliases }: ValueAliasesForm): Promise<void> => {
        try {
            await sessionStore.authorizedRequest((accessToken) =>
                replaceValueAliases(field.key, { value, aliases }, accessToken),
            );
            await Promise.all([
                queryClient.invalidateQueries({
                    queryKey: METADATA_FIELDS_QUERY_KEY,
                }),
                // Filters match a value under its aliases too.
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
                    label={t({ id: 'common.value', message: 'Value' })}
                    value={value}
                    disabled
                    readOnly
                />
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
