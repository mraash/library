import type { ComponentPropsWithRef, ReactElement } from 'react';

import { classNames } from '../lib/class-names';
import styles from './Button.module.css';

export type ButtonVariant = 'primary' | 'secondary';

interface ButtonProps extends ComponentPropsWithRef<'button'> {
    readonly variant?: ButtonVariant;
    /** Keeps the width steady while a counter inside the label ticks down. */
    readonly numeric?: boolean;
}

export function Button({
    variant = 'primary',
    numeric = false,
    type = 'button',
    className,
    ...rest
}: ButtonProps): ReactElement {
    return (
        <button
            type={type}
            className={classNames(
                styles.button,
                styles[variant],
                numeric && styles.numeric,
                className,
            )}
            {...rest}
        />
    );
}
