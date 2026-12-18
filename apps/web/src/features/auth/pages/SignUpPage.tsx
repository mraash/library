import { zodResolver } from '@hookform/resolvers/zod';
import { Trans, useLingui } from '@lingui/react/macro';
import { useNavigate } from '@tanstack/react-router';
import type { ReactElement } from 'react';
import { useForm } from 'react-hook-form';

import { localizedResolver } from '../../../lib/validation';
import { Button } from '../../../ui/Button';
import { Divider } from '../../../ui/Divider';
import { PasswordField } from '../../../ui/PasswordField';
import { TextField } from '../../../ui/TextField';
import { signUp } from '../auth.api';
import { AuthPreferences } from '../components/AuthPreferences';
import { AuthFormError, AuthPanel, AuthScreen } from '../components/AuthScreen';
import { AuthTabs } from '../components/AuthTabs';
import { GoogleSignInButton } from '../components/GoogleSignInButton';
import {
    signUpFormSchema,
    type SignUpFormValues,
} from '../password-form.schema';
import { toFormError } from './submit';

/** Screen a-02. */
export function SignUpPage(): ReactElement {
    const navigate = useNavigate();
    const { t } = useLingui();

    const {
        register,
        handleSubmit,
        setError,
        formState: { errors, isSubmitting },
    } = useForm<SignUpFormValues, unknown, SignUpFormValues>({
        resolver: localizedResolver(zodResolver(signUpFormSchema)),
    });

    const submit = async (values: SignUpFormValues): Promise<void> => {
        try {
            const delivery = await signUp({
                email: values.email,
                password: values.password,
            });

            await navigate({
                to: '/signup/check-email',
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
        <AuthScreen corner={<AuthPreferences />}>
            <AuthPanel
                onSubmit={(event) => {
                    void handleSubmit(submit)(event);
                }}
            >
                <AuthTabs active="sign-up" />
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
                    autoComplete="new-password"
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
                    <Trans id="auth.signUp">Sign up</Trans>
                </Button>
                <Divider label={t({ id: 'common.or', message: 'or' })} />
                <GoogleSignInButton />
            </AuthPanel>
        </AuthScreen>
    );
}
