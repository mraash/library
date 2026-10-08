import { zodResolver } from '@hookform/resolvers/zod';
import { getRouteApi, Link, useNavigate } from '@tanstack/react-router';
import { type ReactElement, useState } from 'react';
import { useForm } from 'react-hook-form';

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
    PASSWORD_HINT,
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
                <AuthHeading>Link has expired</AuthHeading>
                <Button
                    fullWidth
                    onClick={() => {
                        void navigate({ to: '/reset-password' });
                    }}
                >
                    Send new link
                </Button>
                <Link to="/login" className={linkStyles.link}>
                    Back to log in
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

    const {
        register,
        handleSubmit,
        setError,
        formState: { errors, isSubmitting },
    } = useForm<NewPasswordFormValues, unknown, NewPasswordFormValues>({
        resolver: zodResolver(newPasswordFormSchema),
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
                <AuthHeading>New password</AuthHeading>
                <AuthText muted>For {email}</AuthText>
                <PasswordField
                    label="New password"
                    autoComplete="new-password"
                    hint={PASSWORD_HINT}
                    error={errors.password?.message}
                    {...register('password')}
                />
                <PasswordField
                    label="Repeat password"
                    autoComplete="new-password"
                    error={errors.repeatPassword?.message}
                    {...register('repeatPassword')}
                />
                {errors.root?.message === undefined ? null : (
                    <AuthFormError>{errors.root.message}</AuthFormError>
                )}
                <Button type="submit" fullWidth disabled={isSubmitting}>
                    Save and log in
                </Button>
            </AuthPanel>
        </AuthScreen>
    );
}
