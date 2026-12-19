import {
    type EmailInput,
    type EmailRequest,
    emailRequestSchema,
} from '@coorpus/rest-contract';
import { zodResolver } from '@hookform/resolvers/zod';
import { Trans, useLingui } from '@lingui/react/macro';
import { Link, useNavigate } from '@tanstack/react-router';
import type { ReactElement } from 'react';
import { useForm } from 'react-hook-form';

import { localizedResolver } from '../../../lib/validation';
import { Button } from '../../../ui/Button';
import { TextField } from '../../../ui/TextField';
import linkStyles from '../../../ui/TextLink.module.css';
import { requestPasswordReset } from '../auth.api';
import {
    AuthFormError,
    AuthHeading,
    AuthPanel,
    AuthScreen,
    AuthText,
} from '../components/AuthScreen';
import styles from '../components/AuthScreen.module.css';
import { toFormError } from './submit';

/** Screen a-06. */
export function ResetPasswordPage(): ReactElement {
    const navigate = useNavigate();
    const { t } = useLingui();

    const {
        register,
        handleSubmit,
        setError,
        formState: { errors, isSubmitting },
    } = useForm<EmailInput, unknown, EmailRequest>({
        resolver: localizedResolver(zodResolver(emailRequestSchema)),
    });

    const submit = async (values: EmailRequest): Promise<void> => {
        try {
            const delivery = await requestPasswordReset(values.email);

            await navigate({
                to: '/reset-password/check-email',
                state: (previous) => ({
                    ...previous,
                    email: values.email,
                    retryAfterSeconds: delivery.retryAfterSeconds,
                }),
            });
        } catch (error: unknown) {
            setError('root', { message: toFormError(error).message });
        }
    };

    return (
        <AuthScreen>
            <AuthPanel
                onSubmit={(event) => {
                    void handleSubmit(submit)(event);
                }}
            >
                <AuthHeading>
                    <Trans id="auth.resetPassword.title">Reset password</Trans>
                </AuthHeading>
                <AuthText muted>
                    <Trans id="auth.resetPassword.text">
                        Enter the email you use for Coorpus. We will send a link
                        to set a new password.
                    </Trans>
                </AuthText>
                <TextField
                    label={t({ id: 'auth.email', message: 'Email' })}
                    type="email"
                    autoComplete="email"
                    placeholder="name@example.com"
                    error={errors.email?.message}
                    {...register('email')}
                />
                {errors.root?.message === undefined ? null : (
                    <AuthFormError>{errors.root.message}</AuthFormError>
                )}
                <Button type="submit" fullWidth disabled={isSubmitting}>
                    <Trans id="auth.resetPassword.submit">
                        Send reset link
                    </Trans>
                </Button>
                <div className={styles.rowCenter}>
                    <Link to="/login" className={linkStyles.link}>
                        <Trans id="auth.backToLogIn">Back to log in</Trans>
                    </Link>
                </div>
            </AuthPanel>
        </AuthScreen>
    );
}
