import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate } from '@tanstack/react-router';
import type { ReactElement } from 'react';
import { useForm } from 'react-hook-form';

import { Button } from '../../../ui/Button';
import { Divider } from '../../../ui/Divider';
import { PasswordField } from '../../../ui/PasswordField';
import { TextField } from '../../../ui/TextField';
import { signUp } from '../auth.api';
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

    const {
        register,
        handleSubmit,
        setError,
        formState: { errors, isSubmitting },
    } = useForm<SignUpFormValues, unknown, SignUpFormValues>({
        resolver: zodResolver(signUpFormSchema),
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
        <AuthScreen>
            <AuthPanel
                onSubmit={(event) => {
                    void handleSubmit(submit)(event);
                }}
            >
                <AuthTabs active="sign-up" />
                <TextField
                    label="Email"
                    type="email"
                    autoComplete="email"
                    placeholder="name@example.com"
                    error={errors.email?.message}
                    {...register('email')}
                />
                <PasswordField
                    label="Password"
                    autoComplete="new-password"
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
                    Sign up
                </Button>
                <Divider label="or" />
                <GoogleSignInButton />
            </AuthPanel>
        </AuthScreen>
    );
}
