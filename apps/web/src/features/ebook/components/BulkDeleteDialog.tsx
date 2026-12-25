import { Plural, Trans } from '@lingui/react/macro';
import * as AlertDialog from '@radix-ui/react-alert-dialog';
import { useQueryClient } from '@tanstack/react-query';
import { type ReactElement, useState } from 'react';

import { classNames } from '../../../lib/class-names';
import { toFormError } from '../../../lib/forms';
import { Button } from '../../../ui/Button';
import overlayStyles from '../../../ui/Overlay.module.css';
import { sessionStore } from '../../auth/session.store';
import { METADATA_FIELDS_QUERY_KEY } from '../../metadata/metadata.queries';
import { invalidateOrganization } from '../../organization/organization.queries';
import { deleteEbooks } from '../ebook.api';
import styles from './BulkDeleteDialog.module.css';

interface BulkDeleteDialogProps {
    readonly open: boolean;
    readonly onOpenChange: (open: boolean) => void;
    readonly ids: readonly string[];
    /** Called once the books are deleted. */
    readonly onDeleted: () => void;
}

/** Confirms before every selected book is deleted, and deletes them. */
export function BulkDeleteDialog({
    open,
    onOpenChange,
    ids,
    onDeleted,
}: BulkDeleteDialogProps): ReactElement {
    return (
        <AlertDialog.Root open={open} onOpenChange={onOpenChange}>
            <AlertDialog.Portal>
                <AlertDialog.Overlay className={overlayStyles.scrim} />
                <AlertDialog.Content
                    className={classNames(
                        overlayStyles.dialog,
                        overlayStyles.dialogNarrow,
                    )}
                >
                    {/* Mounted on every opening, so each starts afresh. */}
                    <BulkDeleteConfirmation
                        ids={ids}
                        onDone={() => {
                            onOpenChange(false);
                            onDeleted();
                        }}
                    />
                </AlertDialog.Content>
            </AlertDialog.Portal>
        </AlertDialog.Root>
    );
}

interface BulkDeleteConfirmationProps {
    readonly ids: readonly string[];
    readonly onDone: () => void;
}

function BulkDeleteConfirmation({
    ids,
    onDone,
}: BulkDeleteConfirmationProps): ReactElement {
    const queryClient = useQueryClient();
    const [error, setError] = useState<string | null>(null);
    const [deleting, setDeleting] = useState(false);

    const remove = async (): Promise<void> => {
        setDeleting(true);
        setError(null);

        try {
            await sessionStore.authorizedRequest((accessToken) =>
                deleteEbooks({ ids: [...ids] }, accessToken),
            );
            onDone();
        } catch (caught: unknown) {
            setError(toFormError(caught).message);
            setDeleting(false);
        } finally {
            // Some of the books may be gone even when the request failed.
            await Promise.all([
                invalidateOrganization(queryClient),
                queryClient.invalidateQueries({
                    queryKey: METADATA_FIELDS_QUERY_KEY,
                }),
            ]);
        }
    };

    return (
        <>
            <AlertDialog.Title className={overlayStyles.dialogTitle}>
                <Plural
                    id="bulkDelete.title"
                    value={ids.length}
                    one="Delete # book?"
                    other="Delete # books?"
                />
            </AlertDialog.Title>
            <AlertDialog.Description
                className={overlayStyles.dialogDescription}
            >
                <Trans id="bulkDelete.description">
                    This removes the selected books and their files. This cannot
                    be undone.
                </Trans>
            </AlertDialog.Description>
            {error === null ? null : (
                <p role="alert" className={styles.error}>
                    {error}
                </p>
            )}
            <div className={overlayStyles.dialogFooter}>
                <AlertDialog.Cancel asChild>
                    <Button variant="secondary" disabled={deleting}>
                        <Trans id="common.cancel">Cancel</Trans>
                    </Button>
                </AlertDialog.Cancel>
                {/* Not an AlertDialog.Action, which would close at once. */}
                <Button
                    variant="danger"
                    disabled={deleting}
                    onClick={() => {
                        void remove();
                    }}
                >
                    <Trans id="common.delete">Delete</Trans>
                </Button>
            </div>
        </>
    );
}
