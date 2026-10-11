import { zodResolver } from '@hookform/resolvers/zod';
import { Trans, useLingui } from '@lingui/react/macro';
import { getRouteApi, Link, useNavigate } from '@tanstack/react-router';
import { type ReactElement, useState } from 'react';
import { useForm } from 'react-hook-form';

import { localizedResolver } from '../../../lib/validation';
import { Button } from '../../../ui/Button';
import { PasswordField } from '../../../ui/PasswordField';
import linkStyles from '../../../ui/TextLink.module.css';
import { completePasswordReset } from '../auth.api';
import {
    AuthFormError,
    AuthHeading,
    AuthPanel,
    AuthScreen,
    AuthText,
} from '../components/AuthScreen';
import {
    newPasswordFormSchema,
    type NewPasswordFormValues,
    passwordHint,
} from '../password-form.schema';
import { sessionStore } from '../session.store';
import { toFormError } from './submit';

const route = getRouteApi('/reset-password/new');

/** Screens a-08 and a-09. */
export function NewPasswordPage(): ReactElement {
    const ticket = route.useLoaderData();
    const search = route.useSearch();
    const [expired, setExpired] = useState(false);

    if (expired || ticket.status === 'expired') {
        return <LinkExpired />;
    }

    return (
        <NewPasswordForm
            email={ticket.email}
            token={search.token ?? ''}
            onExpired={() => {
                setExpired(true);
            }}
        />
    );
}

/** Screen a-09. */
function LinkExpired(): ReactElement {
    const navigate = useNavigate();

    return (
        <AuthScreen>
            <AuthPanel centered>
                <AuthHeading>
                    <Trans id="auth.newPassword.expired">
                        Link has expired
                    </Trans>
                </AuthHeading>
                <Button
                    fullWidth
                    onClick={() => {
                        void navigate({ to: '/reset-password' });
                    }}
                >
                    <Trans id="auth.sendNewLink">Send new link</Trans>
                </Button>
                <Link to="/login" className={linkStyles.link}>
                    <Trans id="auth.backToLogIn">Back to log in</Trans>
                </Link>
            </AuthPanel>
        </AuthScreen>
    );
}

interface NewPasswordFormProps {
    readonly email: string;
    readonly token: string;
    readonly onExpired: () => void;
}

/** Screen a-08. */
function NewPasswordForm({
    email,
    token,
    onExpired,
}: NewPasswordFormProps): ReactElement {
    const navigate = useNavigate();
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
            const result = await completePasswordReset(token, values.password);

            if (result.status === 'expired') {
                onExpired();

                return;
            }

            sessionStore.adopt(result.session);
            await navigate({ to: '/' });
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
                    <Trans id="auth.newPassword.title">New password</Trans>
                </AuthHeading>
                <AuthText muted>
                    <Trans id="auth.newPassword.forEmail">For {email}</Trans>
                </AuthText>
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
                        id: 'auth.repeatPassword',
                        message: 'Repeat password',
                    })}
                    autoComplete="new-password"
                    error={errors.repeatPassword?.message}
                    {...register('repeatPassword')}
                />
                {errors.root?.message === undefined ? null : (
                    <AuthFormError>{errors.root.message}</AuthFormError>
                )}
                <Button type="submit" fullWidth disabled={isSubmitting}>
                    <Trans id="auth.newPassword.submit">Save and log in</Trans>
                </Button>
            </AuthPanel>
        </AuthScreen>
    );
}
