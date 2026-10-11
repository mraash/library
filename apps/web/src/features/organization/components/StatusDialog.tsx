import { type Status, statusNameSchema } from '@coorpus/rest-contract';
import { zodResolver } from '@hookform/resolvers/zod';
import { Trans, useLingui } from '@lingui/react/macro';
import * as Dialog from '@radix-ui/react-dialog';
import { useQueryClient } from '@tanstack/react-query';
import { type ReactElement, useId } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { toFormError } from '../../../lib/forms';
import { localizedResolver } from '../../../lib/validation';
import { Button } from '../../../ui/Button';
import overlayStyles from '../../../ui/Overlay.module.css';
import { TextField } from '../../../ui/TextField';
import { sessionStore } from '../../auth/session.store';
import { createStatus, updateStatus } from '../organization.api';
import { invalidateOrganization } from '../organization.queries';
import styles from './OrganizationDialog.module.css';

/** What the dialog opens for: a new status, or renaming one. */
export type StatusDialogTarget =
    | { readonly kind: 'create' }
    | { readonly kind: 'edit'; readonly status: Status };

const statusFormSchema = z.object({ name: statusNameSchema });

type StatusForm = z.infer<typeof statusFormSchema>;

interface StatusDialogProps {
    readonly target: StatusDialogTarget | null;
    readonly onClose: () => void;
}

/** Adds a status at the end of the list, or renames one. */
export function StatusDialog({
    target,
    onClose,
}: StatusDialogProps): ReactElement {
    return (
        <Dialog.Root
            open={target !== null}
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
                        {target?.kind === 'edit' ? (
                            <Trans id="statuses.edit">Edit status</Trans>
                        ) : (
                            <Trans id="statuses.add">Add status</Trans>
                        )}
                    </Dialog.Title>
                    {target === null ? null : (
                        <StatusFormBody target={target} onDone={onClose} />
                    )}
                </Dialog.Content>
            </Dialog.Portal>
        </Dialog.Root>
    );
}

function StatusFormBody({
    target,
    onDone,
}: {
    readonly target: StatusDialogTarget;
    readonly onDone: () => void;
}): ReactElement {
    const queryClient = useQueryClient();
    const formId = useId();
    const { t } = useLingui();
    const {
        register,
        handleSubmit,
        setError,
        formState: { errors, isSubmitting },
    } = useForm<StatusForm>({
        resolver: localizedResolver(zodResolver(statusFormSchema)),
        defaultValues: {
            name: target.kind === 'edit' ? target.status.name : '',
        },
    });

    const submit = async (form: StatusForm): Promise<void> => {
        try {
            await sessionStore.authorizedRequest((accessToken) =>
                target.kind === 'edit'
                    ? updateStatus(target.status.id, form, accessToken)
                    : createStatus(form, accessToken),
            );
            // Renaming a status changes how e-books show it.
            await invalidateOrganization(queryClient);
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
                    {target.kind === 'edit' ? (
                        <Trans id="common.save">Save</Trans>
                    ) : (
                        <Trans id="statuses.add">Add status</Trans>
                    )}
                </Button>
            </div>
        </>
    );
}
