import type { ComponentPropsWithoutRef, ReactElement } from 'react';

import { classNames } from '../lib/class-names';
import styles from './Choice.module.css';

interface CheckboxProps extends Omit<
    ComponentPropsWithoutRef<'input'>,
    'type'
> {
    /** Drawn as partly checked, whatever `checked` says. */
    readonly indeterminate?: boolean | undefined;
}

export function Checkbox({
    indeterminate = false,
    className,
    ...rest
}: CheckboxProps): ReactElement {
    return (
        <input
            type="checkbox"
            className={classNames(styles.checkbox, className)}
            ref={(element) => {
                // The DOM has this state as a property only, not an attribute.
                if (element !== null) {
                    element.indeterminate = indeterminate;
                }
            }}
            {...rest}
        />
    );
}
