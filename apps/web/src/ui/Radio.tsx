import type { ComponentPropsWithRef, ReactElement } from 'react';

import { classNames } from '../lib/class-names';
import styles from './Choice.module.css';

type RadioProps = Omit<ComponentPropsWithRef<'input'>, 'type'>;

export function Radio({ className, ...rest }: RadioProps): ReactElement {
    return (
        <input
            type="radio"
            className={classNames(styles.radio, className)}
            {...rest}
        />
    );
}
