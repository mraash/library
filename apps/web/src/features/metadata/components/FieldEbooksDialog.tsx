import type { MetadataField } from '@coorpus/rest-contract';
import { Trans, useLingui } from '@lingui/react/macro';
import * as Dialog from '@radix-ui/react-dialog';
import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import type { ReactElement } from 'react';

import { Button } from '../../../ui/Button';
import overlayStyles from '../../../ui/Overlay.module.css';
import { sessionStore } from '../../auth/session.store';
import { EbookCover } from '../../ebook/components/EbookCover';
import { listAllEbooks } from '../../ebook/ebook.api';
import styles from './FieldEbooksDialog.module.css';

interface FieldEbooksDialogProps {
    readonly field: MetadataField | null;
    readonly onClose: () => void;
}

/** Lists the e-books that have a value in a field, each a link to its page. */
export function FieldEbooksDialog({
    field,
    onClose,
}: FieldEbooksDialogProps): ReactElement {
    const { t } = useLingui();
    const fieldName = field?.name;

    return (
        <Dialog.Root
            open={field !== null}
            onOpenChange={(next) => {
                if (!next) {
                    onClose();
                }
            }}
        >
            <Dialog.Portal>
                <Dialog.Overlay className={overlayStyles.scrim} />
                <Dialog.Content
                    className={overlayStyles.dialog}
                    aria-describedby={undefined}
                >
                    <div className={overlayStyles.dialogHeader}>
                        <Dialog.Title className={overlayStyles.dialogTitle}>
                            <Trans id="field.ebooks.title">
                                Books with &ldquo;{fieldName}&rdquo;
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
                    {field === null ? null : <FieldEbooks field={field} />}
                </Dialog.Content>
            </Dialog.Portal>
        </Dialog.Root>
    );
}

function FieldEbooks({
    field,
}: {
    readonly field: MetadataField;
}): ReactElement {
    const { data, error, isPending } = useQuery({
        // Under ['ebooks'], so refreshing the e-books refreshes this one too.
        queryKey: ['ebooks', 'with-field', field.key],
        queryFn: () =>
            sessionStore.authorizedRequest((accessToken) =>
                listAllEbooks(
                    {
                        filters: [{ field: field.key, operator: 'isNotEmpty' }],
                        sortBy: 'title',
                        sortDir: 'asc',
                    },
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

    if (data.length === 0) {
        return (
            <p className={styles.notice}>
                <Trans id="field.values.empty">
                    No book has a value in this field.
                </Trans>
            </p>
        );
    }

    return (
        <ul className={styles.list}>
            {data.map((ebook) => (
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
