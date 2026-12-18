import { Trans, useLingui } from '@lingui/react/macro';
import { useQuery } from '@tanstack/react-query';
import type { ReactElement } from 'react';

import { toFormError } from '../../../lib/forms';
import { sessionStore } from '../../auth/session.store';
import { formatFileSize } from '../../ebook/file-size';
import { fetchStorageUsage } from '../storage-usage.api';
import styles from './StorageUsage.module.css';

/** How much of the user's storage their files take up. */
export function StorageUsage(): ReactElement {
    const { t } = useLingui();
    const { data, error } = useQuery({
        queryKey: ['storage-usage'],
        queryFn: () =>
            sessionStore.authorizedRequest((accessToken) =>
                fetchStorageUsage(accessToken),
            ),
    });

    if (data === undefined) {
        return error === null ? (
            <p className={styles.notice}>
                <Trans id="common.loading">Loading…</Trans>
            </p>
        ) : (
            <p role="alert" className={styles.error}>
                {toFormError(error).message}
            </p>
        );
    }

    const { usedBytes, limitBytes } = data;
    const used = formatFileSize(usedBytes);
    const limit = formatFileSize(limitBytes);
    const usage = t({
        id: 'settings.storage.usage',
        message: `${used} of ${limit}`,
    });
    const filled = Math.min(usedBytes / limitBytes, 1);

    return (
        <div className={styles.usage}>
            <span>{usage}</span>
            <div
                role="meter"
                aria-label={t({
                    id: 'settings.storage.title',
                    message: 'Storage',
                })}
                aria-valuemin={0}
                aria-valuemax={limitBytes}
                aria-valuenow={Math.min(usedBytes, limitBytes)}
                aria-valuetext={usage}
                className={styles.track}
            >
                <div
                    className={styles.fill}
                    style={{ width: `${String(filled * 100)}%` }}
                />
            </div>
        </div>
    );
}
