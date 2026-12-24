import type { ComponentPropsWithRef, ReactElement } from 'react';

import { classNames } from '../lib/class-names';
import styles from './Field.module.css';

interface TextAreaProps extends ComponentPropsWithRef<'textarea'> {
    readonly invalid?: boolean | undefined;
}

export function TextArea({
    invalid = false,
    className,
    ...rest
}: TextAreaProps): ReactElement {
    return (
        <textarea
            aria-invalid={invalid}
            className={classNames(
                styles.control,
                styles.textarea,
                invalid && styles.controlInvalid,
                className,
            )}
            {...rest}
        />
    );
}
