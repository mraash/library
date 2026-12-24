import { useLingui } from '@lingui/react/macro';
import type { ComponentPropsWithRef, ReactElement } from 'react';

import { classNames } from '../lib/class-names';
import { UNAVAILABLE_TITLE } from './button-look';
import fieldStyles from './Field.module.css';
import { Icon } from './Icon';
import styles from './Select.module.css';

interface SelectProps extends ComponentPropsWithRef<'select'> {
    /** The feature behind it does not exist yet: drawn as designed, inert. */
    readonly unavailable?: boolean;
}

/** A native select drawn as the design's dropdown control. */
export function Select({
    unavailable = false,
    disabled,
    title,
    className,
    ...rest
}: SelectProps): ReactElement {
    const { t } = useLingui();

    return (
        <span className={classNames(styles.wrapper, className)}>
            <select
                className={classNames(
                    fieldStyles.control,
                    unavailable && fieldStyles.unavailable,
                    styles.select,
                )}
                disabled={unavailable || disabled}
                title={unavailable ? t(UNAVAILABLE_TITLE) : title}
                {...rest}
            />
            <Icon name="expand_more" className={styles.chevron} />
        </span>
    );
}
