import type { Ebook, FilterCondition } from '@coorpus/rest-contract';
import { Trans, useLingui } from '@lingui/react/macro';
import * as Dialog from '@radix-ui/react-dialog';
import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import type { ReactElement } from 'react';

import { Button } from '../../../ui/Button';
import overlayStyles from '../../../ui/Overlay.module.css';
import linkStyles from '../../../ui/TextLink.module.css';
import { sessionStore } from '../../auth/session.store';
import { listAllEbooks } from '../ebook.api';
import styles from './EbookCount.module.css';
import { EbookCover } from './EbookCover';

interface CountedEbooks {
    /** The filter that finds the counted e-books. */
    readonly condition: FilterCondition;
    /** Leaves out what the filter finds beyond the counted e-books. */
    readonly isCounted?: ((ebook: Ebook) => boolean) | undefined;
}

interface EbookCountProps extends CountedEbooks {
    readonly count: number;
    /** What the counted e-books have in common: a field, a value, a status. */
    readonly name: string;
}

/**
 * How many e-books have something, as a link that opens the list of them.
 * Every count of e-books in a table is shown with this.
 */
export function EbookCount({
    count,
    name,
    condition,
    isCounted,
}: EbookCountProps): ReactElement {
    const { t } = useLingui();
    const label = t({
        id: 'ebookCount.showNamed',
        message: `Show books with ${name}`,
    });

    return (
        <Dialog.Root>
            <Dialog.Trigger
                className={linkStyles.link}
                aria-label={`${String(count)}, ${label}`}
                title={t({ id: 'ebookCount.show', message: 'Show books' })}
            >
                {count}
            </Dialog.Trigger>
            <Dialog.Portal>
                <Dialog.Overlay className={overlayStyles.scrim} />
                <Dialog.Content
                    className={overlayStyles.dialog}
                    aria-describedby={undefined}
                >
                    <div className={overlayStyles.dialogHeader}>
                        <Dialog.Title className={overlayStyles.dialogTitle}>
                            <Trans id="ebookCount.title">
                                Books with &ldquo;{name}&rdquo;
                            </Trans>
                        </Dialog.Title>
                        <Dialog.Close asChild>
                            <Button
                                variant="ghost"
                                size="small"
                                iconOnly
                                leadingIcon="close"
                                aria-label={t({
                                    id: 'common.close',
                                    message: 'Close',
                                })}
                            />
                        </Dialog.Close>
                    </div>
                    {/* Mounted while the dialog is open, so loaded only then. */}
                    <CountedEbookList
                        condition={condition}
                        isCounted={isCounted}
                    />
                </Dialog.Content>
            </Dialog.Portal>
        </Dialog.Root>
    );
}

function CountedEbookList({
    condition,
    isCounted = () => true,
}: CountedEbooks): ReactElement {
    const { data, error, isPending } = useQuery({
        // Under ['ebooks'], so refreshing the e-books refreshes this one too.
        queryKey: ['ebooks', 'counted', condition],
        queryFn: () =>
            sessionStore.authorizedRequest((accessToken) =>
                listAllEbooks(
                    { filters: [condition], sortBy: 'title', sortDir: 'asc' },
                    accessToken,
                ),
            ),
    });

    if (isPending) {
        return (
            <p className={styles.notice}>
                <Trans id="common.loading">Loading…</Trans>
            </p>
        );
    }

    if (error !== null) {
        return (
            <p role="alert" className={styles.error}>
                {error.message}
            </p>
        );
    }

    const ebooks = data.filter(isCounted);

    if (ebooks.length === 0) {
        return (
            <p className={styles.notice}>
                <Trans id="ebookCount.none">No books.</Trans>
            </p>
        );
    }

    return (
        <ul className={styles.list}>
            {ebooks.map((ebook) => (
                <li key={ebook.id} className={styles.item}>
                    <Link
                        to="/book/$slug"
                        params={{ slug: ebook.slug }}
                        className={styles.link}
                    >
                        <EbookCover ebook={ebook} size="thumbnail" />
                        <span className={styles.title}>{ebook.title}</span>
                    </Link>
                </li>
            ))}
        </ul>
    );
}
