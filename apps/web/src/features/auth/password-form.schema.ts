import {
    emailInputSchema,
    PASSWORD_MIN_LENGTH,
    passwordSchema,
    storedPasswordSchema,
} from '@coorpus/rest-contract';
import { plural, t } from '@lingui/core/macro';
import { z } from 'zod';

export function passwordHint(): string {
    return t({
        id: 'auth.password.hint',
        message: plural(PASSWORD_MIN_LENGTH, {
            one: 'At least # character',
            other: 'At least # characters',
        }),
    });
}

const REPEAT_MISMATCH = {
    path: ['repeatPassword'],
    error: () =>
        t({ id: 'auth.password.mismatch', message: 'Passwords do not match' }),
};

/**
 * Repeating the password is a form concern: the API never sees the second
 * field, so these schemas live with the screens instead of in the contract.
 */
export const signUpFormSchema = z
    .object({
        email: emailInputSchema,
        password: passwordSchema,
        repeatPassword: z.string(),
    })
    .refine(
        (values) => values.password === values.repeatPassword,
        REPEAT_MISMATCH,
    );

export type SignUpFormValues = z.input<typeof signUpFormSchema>;

export const newPasswordFormSchema = z
    .object({
        password: passwordSchema,
        repeatPassword: z.string(),
    })
    .refine(
        (values) => values.password === values.repeatPassword,
        REPEAT_MISMATCH,
    );

export type NewPasswordFormValues = z.input<typeof newPasswordFormSchema>;

export const changePasswordFormSchema = z
    .object({
        currentPassword: storedPasswordSchema,
        password: passwordSchema,
        repeatPassword: z.string(),
    })
    .refine(
        (values) => values.password === values.repeatPassword,
        REPEAT_MISMATCH,
    );

export type ChangePasswordFormValues = z.input<typeof changePasswordFormSchema>;
