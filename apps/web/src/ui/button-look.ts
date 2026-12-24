import { msg } from '@lingui/core/macro';

import { classNames } from '../lib/class-names';
import styles from './Button.module.css';
import type { IconName } from './Icon';

export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost';

export type ButtonSize = 'regular' | 'small';

export interface ButtonLook {
    readonly variant?: ButtonVariant | undefined;
    readonly size?: ButtonSize | undefined;
    /** Drawn as a toggle that is on. */
    readonly active?: boolean | undefined;
    readonly fullWidth?: boolean | undefined;
    readonly iconOnly?: boolean | undefined;
    readonly leadingIcon?: IconName | undefined;
    readonly trailingIcon?: IconName | undefined;
    /** Keeps the width steady while a counter inside the label ticks down. */
    readonly numeric?: boolean | undefined;
    /** The feature behind it does not exist yet: drawn as designed, inert. */
    readonly unavailable?: boolean | undefined;
}

export const UNAVAILABLE_TITLE = msg({
    id: 'common.notAvailable',
    message: 'Not available yet',
});

/** The class list of a button, for elements that only look like one. */
export function buttonClassName({
    variant = 'primary',
    size = 'regular',
    active = false,
    fullWidth = false,
    iconOnly = false,
    leadingIcon,
    trailingIcon,
    numeric = false,
    unavailable = false,
}: ButtonLook): string {
    return classNames(
        styles.button,
        styles[variant],
        size === 'small' && styles.small,
        active && styles.active,
        fullWidth && styles.fullWidth,
        iconOnly && styles.iconOnly,
        !iconOnly && leadingIcon !== undefined && styles.withLeadingIcon,
        !iconOnly && trailingIcon !== undefined && styles.withTrailingIcon,
        numeric && styles.numeric,
        unavailable && styles.unavailable,
    );
}
