import { Trans, useLingui } from '@lingui/react/macro';
import type { ComponentPropsWithRef, ReactElement, ReactNode } from 'react';

import { classNames } from '../lib/class-names';
import { Icon, type IconName } from './Icon';
import styles from './SelectionBar.module.css';

interface SelectionBarProps {
    readonly count: number;
    readonly onClose: () => void;
    /** The actions, each a SelectionAction. */
    readonly children: ReactNode;
}

/** How many items are picked in select mode, and the actions on them. */
export function SelectionBar({
    count,
    onClose,
    children,
}: SelectionBarProps): ReactElement {
    const { t } = useLingui();

    return (
        <div
            className={styles.bar}
            role="toolbar"
            aria-label={t({ id: 'selection.label', message: 'Selection' })}
        >
            <b className={styles.count}>
                <Trans id="selection.count">{count} selected</Trans>
            </b>
            {children}
            <span className={styles.divider} />
            <button
                type="button"
                aria-label={t({
                    id: 'selection.leave',
                    message: 'Leave select mode',
                })}
                title={t({
                    id: 'selection.leave',
                    message: 'Leave select mode',
                })}
                className={classNames(styles.action, styles.iconOnly)}
                onClick={onClose}
            >
                <Icon name="close" />
            </button>
        </div>
    );
}

interface SelectionActionProps extends Omit<
    ComponentPropsWithRef<'button'>,
    'aria-label' | 'children' | 'className' | 'title' | 'type'
> {
    readonly icon: IconName;
    readonly label: string;
    /** Set when the action cannot run on the current selection. */
    readonly blockedReason?: string | undefined;
}

export function SelectionAction({
    icon,
    label,
    blockedReason,
    disabled = false,
    ...rest
}: SelectionActionProps): ReactElement {
    const blocked = blockedReason !== undefined;

    return (
        <button
            type="button"
            aria-label={label}
            title={blockedReason ?? label}
            disabled={blocked || disabled}
            className={classNames(styles.action, blocked && styles.blocked)}
            {...rest}
        >
            <Icon name={icon} />
            <span className={styles.label}>{label}</span>
        </button>
    );
}
