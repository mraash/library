import { Trans } from '@lingui/react/macro';
import type { ReactElement } from 'react';

import { PageHeader } from '../../../layout/PageHeader';
import { BackToCatalog } from './BackToCatalog';
import styles from './EbookPageFallback.module.css';

interface EbookPageFallbackProps {
    readonly isPending: boolean;
    readonly error: Error | null;
}

/** A book page while its e-book is loading or could not be loaded. */
export function EbookPageFallback({
    isPending,
    error,
}: EbookPageFallbackProps): ReactElement {
    return (
        <>
            <PageHeader>
                <BackToCatalog />
            </PageHeader>
            {isPending ? (
                <p className={styles.notice}>
                    <Trans id="common.loading">Loading…</Trans>
                </p>
            ) : null}
            {error === null ? null : (
                <p role="alert" className={styles.error}>
                    {error.message}
                </p>
            )}
        </>
    );
}
