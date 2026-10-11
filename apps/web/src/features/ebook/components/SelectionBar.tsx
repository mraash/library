import { Trans, useLingui } from '@lingui/react/macro';
import type { ReactElement } from 'react';

import { classNames } from '../../../lib/class-names';
import { UNAVAILABLE_TITLE } from '../../../ui/button-look';
import { Icon, type IconName } from '../../../ui/Icon';
import { MAX_DOWNLOAD_MANY } from '../catalog';
import styles from './SelectionBar.module.css';

interface SelectionBarProps {
    readonly count: number;
    readonly onEdit: () => void;
    readonly onSetStatus: () => void;
    readonly onSetCategory: () => void;
    readonly onDownload: () => void;
    readonly onClose: () => void;
}

/** Actions on the e-books picked in select mode. */
export function SelectionBar({
    count,
    onEdit,
    onSetStatus,
    onSetCategory,
    onDownload,
    onClose,
}: SelectionBarProps): ReactElement {
    const { t } = useLingui();
    const emptyReason = count === 0 ? t`Nothing is selected` : undefined;
    const downloadBlockedReason =
        count > MAX_DOWNLOAD_MANY
            ? t`At most ${MAX_DOWNLOAD_MANY} e-books can be downloaded at once`
            : undefined;

    return (
        <div className={styles.bar} role="toolbar" aria-label={t`Selection`}>
            <b className={styles.count}>
                <Trans>{count} selected</Trans>
            </b>
            <Action
                icon="edit"
                label={t`Edit`}
                blockedReason={emptyReason}
                onClick={onEdit}
            />
            <Action
                icon="label"
                label={t`Set status`}
                blockedReason={emptyReason}
                onClick={onSetStatus}
            />
            <Action
                icon="folder"
                label={t`Set category`}
                blockedReason={emptyReason}
                onClick={onSetCategory}
            />
            <Action
                icon="download"
                label={t`Download`}
                blockedReason={emptyReason ?? downloadBlockedReason}
                onClick={onDownload}
            />
            <Action icon="delete" label={t`Delete`} unavailable />
            <span className={styles.divider} />
            <button
                type="button"
                aria-label={t`Leave select mode`}
                title={t`Leave select mode`}
                className={classNames(styles.action, styles.iconOnly)}
                onClick={onClose}
            >
                <Icon name="close" />
            </button>
        </div>
    );
}

interface ActionProps {
    readonly icon: IconName;
    readonly label: string;
    /** The feature behind it does not exist yet: drawn as designed, inert. */
    readonly unavailable?: boolean;
    /** Set when the action exists but cannot run on the current selection. */
    readonly blockedReason?: string | undefined;
    readonly onClick?: () => void;
}

function Action({
    icon,
    label,
    unavailable = false,
    blockedReason,
    onClick,
}: ActionProps): ReactElement {
    const { t } = useLingui();
    const blocked = blockedReason !== undefined;

    return (
        <button
            type="button"
            aria-label={label}
            title={
                unavailable ? t(UNAVAILABLE_TITLE) : (blockedReason ?? label)
            }
            disabled={unavailable || blocked}
            className={classNames(styles.action, blocked && styles.blocked)}
            onClick={onClick}
        >
            <Icon name={icon} />
            <span className={styles.label}>{label}</span>
        </button>
    );
}
