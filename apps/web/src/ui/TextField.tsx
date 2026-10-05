import { type ComponentPropsWithRef, type ReactElement, useId } from 'react';

import { classNames } from '../lib/class-names';
import { Field } from './Field';
import styles from './Field.module.css';

interface TextFieldProps extends ComponentPropsWithRef<'input'> {
    readonly label: string;
    readonly hint?: string | undefined;
    readonly error?: string | undefined;
}

export function TextField({
    label,
    hint,
    error,
    className,
    id,
    ...rest
}: TextFieldProps): ReactElement {
    const generatedId = useId();
    const inputId = id ?? generatedId;

    return (
        <Field id={inputId} label={label} hint={hint} error={error}>
            <input
                id={inputId}
                aria-invalid={error !== undefined}
                className={classNames(
                    styles.control,
                    error !== undefined && styles.controlInvalid,
                    className,
                )}
                {...rest}
            />
        </Field>
    );
}
