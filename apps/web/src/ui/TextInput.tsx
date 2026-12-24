import type { ComponentPropsWithRef, ReactElement } from 'react';

import { classNames } from '../lib/class-names';
import styles from './Field.module.css';

interface TextInputProps extends ComponentPropsWithRef<'input'> {
    readonly invalid?: boolean | undefined;
}

/** A one-line input on its own; TextField adds the label and the error. */
export function TextInput({
    invalid = false,
    className,
    ...rest
}: TextInputProps): ReactElement {
    return (
        <input
            aria-invalid={invalid}
            className={classNames(
                styles.control,
                invalid && styles.controlInvalid,
                className,
            )}
            {...rest}
        />
    );
}
