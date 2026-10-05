import {
    emailInputSchema,
    PASSWORD_MIN_LENGTH,
    passwordSchema,
} from '@coorpus/rest-contract';
import { z } from 'zod';

export const PASSWORD_HINT = `At least ${String(PASSWORD_MIN_LENGTH)} characters`;

const REPEAT_MISMATCH = {
    path: ['repeatPassword'],
    error: 'Passwords do not match',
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
