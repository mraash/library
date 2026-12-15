import { zodResolver } from '@hookform/resolvers/zod';
import { Trans, useLingui } from '@lingui/react/macro';
import * as Dialog from '@radix-ui/react-dialog';
import { type ReactElement, useId } from 'react';
import { useForm } from 'react-hook-form';

import { classNames } from '../../lib/class-names';
import { toFormError } from '../../lib/forms';
import { localizedResolver } from '../../lib/validation';
import { Button } from '../../ui/Button';
import overlayStyles from '../../ui/Overlay.module.css';
import { PasswordField } from '../../ui/PasswordField';
import { changePassword } from '../auth/auth.api';
import {
    changePasswordFormSchema,
    type ChangePasswordFormValues,
    passwordHint,
} from '../auth/password-form.schema';
import { sessionStore } from '../auth/session.store';
import styles from './ChangePasswordDialog.module.css';

/** The API's answer when the current password does not match. */
const WRONG_CURRENT_PASSWORD_STATUS = 403;

/** The API's answer when the account has no password to change. */
const NO_PASSWORD_STATUS = 409;

interface ChangePasswordDialogProps {
    readonly open: boolean;
    readonly onClose: () => void;
}

/** Screen f-02. */
export function ChangePasswordDialog({
    open,
    onClose,
}: ChangePasswordDialogProps): ReactElement {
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
                            <Trans id="account.changePassword">
                                Change password
                            </Trans>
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
                    {open ? <ChangePasswordForm onDone={onClose} /> : null}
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

            if (error.status === NO_PASSWORD_STATUS) {
                setError('root', {
                    message: t({
                        id: 'account.password.none',
                        message:
                            'This account has no password yet. Set one with "Forgot password?" on the log-in screen',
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
                    <Trans id="account.password.save">Save password</Trans>
                </Button>
            </div>
        </>
    );
}
