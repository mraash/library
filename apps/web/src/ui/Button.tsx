import { useLingui } from '@lingui/react/macro';
import type { ComponentPropsWithRef, ReactElement, ReactNode } from 'react';

import { classNames } from '../lib/class-names';
import styles from './Button.module.css';
import {
    buttonClassName,
    type ButtonLook,
    UNAVAILABLE_TITLE,
} from './button-look';
import { Icon, type IconName } from './Icon';

const ICON_SIZE = 16;

interface ButtonContentProps {
    readonly leadingIcon?: IconName | undefined;
    readonly trailingIcon?: IconName | undefined;
    readonly children?: ReactNode;
}

/** The inside of a button: the label between its optional icons. */
export function ButtonContent({
    leadingIcon,
    trailingIcon,
    children,
}: ButtonContentProps): ReactElement {
    return (
        <>
            {leadingIcon === undefined ? null : (
                <Icon
                    name={leadingIcon}
                    size={ICON_SIZE}
                    className={styles.icon}
                />
            )}
            {children}
            {trailingIcon === undefined ? null : (
                <Icon
                    name={trailingIcon}
                    size={ICON_SIZE}
                    className={styles.icon}
                />
            )}
        </>
    );
}

interface ButtonProps extends ComponentPropsWithRef<'button'>, ButtonLook {}

export function Button({
    variant,
    size,
    active,
    fullWidth,
    iconOnly,
    leadingIcon,
    trailingIcon,
    numeric,
    unavailable = false,
    type = 'button',
    className,
    disabled,
    title,
    children,
    ...rest
}: ButtonProps): ReactElement {
    const { t } = useLingui();

    return (
        <button
            type={type}
            className={classNames(
                buttonClassName({
                    variant,
                    size,
                    active,
                    fullWidth,
                    iconOnly,
                    leadingIcon,
                    trailingIcon,
                    numeric,
                    unavailable,
                }),
                className,
            )}
            disabled={unavailable || disabled}
            title={unavailable ? t(UNAVAILABLE_TITLE) : title}
            {...rest}
        >
            <ButtonContent
                leadingIcon={leadingIcon}
                trailingIcon={trailingIcon}
            >
                {children}
            </ButtonContent>
        </button>
    );
}
