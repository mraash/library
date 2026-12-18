import {
    type CredentialsInput,
    type CredentialsRequest,
    credentialsRequestSchema,
} from '@coorpus/rest-contract';
import { zodResolver } from '@hookform/resolvers/zod';
import { Trans, useLingui } from '@lingui/react/macro';
import { Link, useNavigate, useRouterState } from '@tanstack/react-router';
import type { ReactElement } from 'react';
import { useForm } from 'react-hook-form';

import { localizedResolver } from '../../../lib/validation';
import { Button } from '../../../ui/Button';
import { Divider } from '../../../ui/Divider';
import { PasswordField } from '../../../ui/PasswordField';
import { TextField } from '../../../ui/TextField';
import linkStyles from '../../../ui/TextLink.module.css';
import { logIn } from '../auth.api';
import { AuthPreferences } from '../components/AuthPreferences';
import { AuthFormError, AuthPanel, AuthScreen } from '../components/AuthScreen';
import styles from '../components/AuthScreen.module.css';
import { AuthTabs } from '../components/AuthTabs';
import { GoogleSignInButton } from '../components/GoogleSignInButton';
import { sessionStore } from '../session.store';
import { toFormError, UNCONFIRMED_EMAIL_STATUS } from './submit';

/** Screen a-01. */
export function LogInPage(): ReactElement {
    const navigate = useNavigate();
    const { t } = useLingui();
    // Google sign-in reports a failure by sending the browser back with the
    // reason in the URL fragment.
    const hash = useRouterState({ select: (state) => state.location.hash });
    const redirectError = new URLSearchParams(hash).get('error');

    const {
        register,
        handleSubmit,
        setError,
        formState: { errors, isSubmitting },
    } = useForm<CredentialsInput, unknown, CredentialsRequest>({
        resolver: localizedResolver(zodResolver(credentialsRequestSchema)),
    });

    const submit = async (values: CredentialsRequest): Promise<void> => {
        try {
            sessionStore.adopt(await logIn(values));
            await navigate({ to: '/' });
        } catch (error: unknown) {
            const formError = toFormError(error);

            if (formError.status === UNCONFIRMED_EMAIL_STATUS) {
                await navigate({
                    to: '/signup/check-email',
                    state: (previous) => ({
                        ...previous,
                        email: values.email,
                        retryAfterSeconds: 0,
                    }),
                });

                return;
            }

            setError('root', { message: formError.message });
        }
    };

    const formError = errors.root?.message ?? redirectError;

    return (
        <AuthScreen corner={<AuthPreferences />}>
            <AuthPanel
                onSubmit={(event) => {
                    void handleSubmit(submit)(event);
                }}
            >
                <AuthTabs active="log-in" />
                <TextField
                    label={t({ id: 'auth.email', message: 'Email' })}
                    type="email"
                    autoComplete="email"
                    placeholder="name@example.com"
                    error={errors.email?.message}
                    {...register('email')}
                />
                <PasswordField
                    label={t({ id: 'common.password', message: 'Password' })}
                    autoComplete="current-password"
                    error={errors.password?.message}
                    {...register('password')}
                />
                <div className={styles.rowEnd}>
                    <Link to="/reset-password" className={linkStyles.link}>
                        <Trans id="auth.forgotPassword">Forgot password?</Trans>
                    </Link>
                </div>
                {formError === null ? null : (
                    <AuthFormError>{formError}</AuthFormError>
                )}
                <Button type="submit" fullWidth disabled={isSubmitting}>
                    <Trans id="auth.logIn">Log in</Trans>
                </Button>
                <Divider label={t({ id: 'common.or', message: 'or' })} />
                <GoogleSignInButton />
            </AuthPanel>
        </AuthScreen>
    );
}
