import { zodResolver } from '@hookform/resolvers/zod';
import { Trans, useLingui } from '@lingui/react/macro';
import * as Dialog from '@radix-ui/react-dialog';
import { useQueryClient } from '@tanstack/react-query';
import { type ReactElement, useId } from 'react';
import { useForm } from 'react-hook-form';

import { classNames } from '../../lib/class-names';
import { toFormError } from '../../lib/forms';
import { localizedResolver } from '../../lib/validation';
import { Button } from '../../ui/Button';
import overlayStyles from '../../ui/Overlay.module.css';
import { PasswordField } from '../../ui/PasswordField';
import { changePassword, setPassword } from '../auth/auth.api';
import {
    changePasswordFormSchema,
    type ChangePasswordFormValues,
    newPasswordFormSchema,
    type NewPasswordFormValues,
    passwordHint,
} from '../auth/password-form.schema';
import { sessionStore } from '../auth/session.store';
import { ACCOUNT_QUERY_KEY } from './account.queries';
import styles from './PasswordDialog.module.css';

/** The API's answer when the current password does not match. */
const WRONG_CURRENT_PASSWORD_STATUS = 403;

/**
 * The API's answer when the account turns out to have, or not to have, a
 * password after all: it changed since the account page was loaded.
 */
const PASSWORD_STATE_CONFLICT_STATUS = 409;

/**
 * What the dialog does: change the password an account has, or set the first
 * one for an account that only signs in through Google.
 */
export type PasswordDialogMode = 'change' | 'set';

interface PasswordDialogProps {
    readonly mode: PasswordDialogMode;
    readonly open: boolean;
    readonly onClose: () => void;
}

/** Screen f-02, and the same dialog without the current password. */
export function PasswordDialog({
    mode,
    open,
    onClose,
}: PasswordDialogProps): ReactElement {
    const { t } = useLingui();

    return (
        <Dialog.Root
            open={open}
            onOpenChange={(next) => {
                if (!next) {
                    onClose();
                }
            }}
        >
            <Dialog.Portal>
                <Dialog.Overlay className={overlayStyles.scrim} />
                <Dialog.Content
                    className={classNames(overlayStyles.dialog, styles.dialog)}
                    aria-describedby={undefined}
                >
                    <div className={overlayStyles.dialogHeader}>
                        <Dialog.Title className={overlayStyles.dialogTitle}>
                            {mode === 'change' ? (
                                <Trans id="account.changePassword">
                                    Change password
                                </Trans>
                            ) : (
                                <Trans id="account.setPassword">
                                    Set password
                                </Trans>
                            )}
                        </Dialog.Title>
                        <Dialog.Close asChild>
                            <Button
                                variant="ghost"
                                size="small"
                                iconOnly
                                leadingIcon="close"
                                aria-label={t({
                                    id: 'common.close',
                                    message: 'Close',
                                })}
                            />
                        </Dialog.Close>
                    </div>
                    {!open ? null : mode === 'change' ? (
                        <ChangePasswordForm onDone={onClose} />
                    ) : (
                        <SetPasswordForm onDone={onClose} />
                    )}
                </Dialog.Content>
            </Dialog.Portal>
        </Dialog.Root>
    );
}

function ChangePasswordForm({
    onDone,
}: {
    readonly onDone: () => void;
}): ReactElement {
    const formId = useId();
    const queryClient = useQueryClient();
    const { t } = useLingui();
    const {
        register,
        handleSubmit,
        setError,
        formState: { errors, isSubmitting },
    } = useForm<ChangePasswordFormValues, unknown, ChangePasswordFormValues>({
        resolver: localizedResolver(zodResolver(changePasswordFormSchema)),
    });

    const submit = async (values: ChangePasswordFormValues): Promise<void> => {
        try {
            const session = await sessionStore.authorizedRequest(
                (accessToken) =>
                    changePassword(
                        {
                            currentPassword: values.currentPassword,
                            newPassword: values.password,
                        },
                        accessToken,
                    ),
            );

            // The API ended every other session, the one in use included.
            sessionStore.adopt(session);
            onDone();
        } catch (caught: unknown) {
            const error = toFormError(caught);

            if (error.status === WRONG_CURRENT_PASSWORD_STATUS) {
                setError('currentPassword', {
                    message: t({
                        id: 'account.password.currentIncorrect',
                        message: 'Current password is incorrect',
                    }),
                });

                return;
            }

            if (error.status === PASSWORD_STATE_CONFLICT_STATUS) {
                await queryClient.invalidateQueries({
                    queryKey: ACCOUNT_QUERY_KEY,
                });
                setError('root', {
                    message: t({
                        id: 'account.password.none',
                        message: 'This account has no password yet',
                    }),
                });

                return;
            }

            setError('root', { message: error.message });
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
                <PasswordField
                    label={t({
                        id: 'account.password.current',
                        message: 'Current password',
                    })}
                    autoComplete="current-password"
                    error={errors.currentPassword?.message}
                    {...register('currentPassword')}
                />
                <PasswordField
                    label={t({
                        id: 'auth.newPassword.title',
                        message: 'New password',
                    })}
                    autoComplete="new-password"
                    hint={passwordHint()}
                    error={errors.password?.message}
                    {...register('password')}
                />
                <PasswordField
                    label={t({
                        id: 'account.password.repeatNew',
                        message: 'Repeat new password',
                    })}
                    autoComplete="new-password"
                    error={errors.repeatPassword?.message}
                    {...register('repeatPassword')}
                />
                <FormError message={errors.root?.message} />
            </form>
            <PasswordDialogFooter formId={formId} submitting={isSubmitting} />
        </>
    );
}

function SetPasswordForm({
    onDone,
}: {
    readonly onDone: () => void;
}): ReactElement {
    const formId = useId();
    const queryClient = useQueryClient();
    const { t } = useLingui();
    const {
        register,
        handleSubmit,
        setError,
        formState: { errors, isSubmitting },
    } = useForm<NewPasswordFormValues, unknown, NewPasswordFormValues>({
        resolver: localizedResolver(zodResolver(newPasswordFormSchema)),
    });

    const submit = async (values: NewPasswordFormValues): Promise<void> => {
        try {
            await sessionStore.authorizedRequest((accessToken) =>
                setPassword({ newPassword: values.password }, accessToken),
            );
            // The page offers changing the password from now on.
            await queryClient.invalidateQueries({
                queryKey: ACCOUNT_QUERY_KEY,
            });
            onDone();
        } catch (caught: unknown) {
            const error = toFormError(caught);

            if (error.status === PASSWORD_STATE_CONFLICT_STATUS) {
                await queryClient.invalidateQueries({
                    queryKey: ACCOUNT_QUERY_KEY,
                });
                setError('root', {
                    message: t({
                        id: 'account.password.alreadySet',
                        message: 'This account already has a password',
                    }),
                });

                return;
            }

            setError('root', { message: error.message });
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
                <PasswordField
                    label={t({
                        id: 'auth.newPassword.title',
                        message: 'New password',
                    })}
                    autoComplete="new-password"
                    hint={passwordHint()}
                    error={errors.password?.message}
                    {...register('password')}
                />
                <PasswordField
                    label={t({
                        id: 'account.password.repeatNew',
                        message: 'Repeat new password',
                    })}
                    autoComplete="new-password"
                    error={errors.repeatPassword?.message}
                    {...register('repeatPassword')}
                />
                <FormError message={errors.root?.message} />
            </form>
            <PasswordDialogFooter formId={formId} submitting={isSubmitting} />
        </>
    );
}

function FormError({
    message,
}: {
    readonly message: string | undefined;
}): ReactElement | null {
    if (message === undefined) {
        return null;
    }

    return (
        <p role="alert" className={styles.error}>
            {message}
        </p>
    );
}

function PasswordDialogFooter({
    formId,
    submitting,
}: {
    readonly formId: string;
    readonly submitting: boolean;
}): ReactElement {
    return (
        <div className={overlayStyles.dialogFooter}>
            <Dialog.Close asChild>
                <Button variant="secondary">
                    <Trans id="common.cancel">Cancel</Trans>
                </Button>
            </Dialog.Close>
            <Button type="submit" form={formId} disabled={submitting}>
                <Trans id="account.password.save">Save password</Trans>
            </Button>
        </div>
    );
}
