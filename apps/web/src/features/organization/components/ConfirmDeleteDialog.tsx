import { Trans } from '@lingui/react/macro';
import * as AlertDialog from '@radix-ui/react-alert-dialog';
import type { ReactElement } from 'react';

import { classNames } from '../../../lib/class-names';
import { Button } from '../../../ui/Button';
import overlayStyles from '../../../ui/Overlay.module.css';

interface ConfirmDeleteDialogProps {
    /** The name of what is being deleted; null keeps the dialog closed. */
    readonly name: string | null;
    readonly onClose: () => void;
    readonly onConfirm: () => void;
}

/** Confirms before an unused category or status is deleted. */
export function ConfirmDeleteDialog({
    name,
    onClose,
    onConfirm,
}: ConfirmDeleteDialogProps): ReactElement {
    return (
        <AlertDialog.Root
            open={name !== null}
            onOpenChange={(next) => {
                if (!next) {
                    onClose();
                }
            }}
        >
            <AlertDialog.Portal>
                <AlertDialog.Overlay className={overlayStyles.scrim} />
                <AlertDialog.Content
                    className={classNames(
                        overlayStyles.dialog,
                        overlayStyles.dialogNarrow,
                    )}
                >
                    <AlertDialog.Title className={overlayStyles.dialogTitle}>
                        <Trans id="organization.delete.title">
                            Delete &ldquo;{name}&rdquo;?
                        </Trans>
                    </AlertDialog.Title>
                    <AlertDialog.Description
                        className={overlayStyles.dialogDescription}
                    >
                        <Trans id="common.cannotBeUndone">
                            This cannot be undone.
                        </Trans>
                    </AlertDialog.Description>
                    <div className={overlayStyles.dialogFooter}>
                        <AlertDialog.Cancel asChild>
                            <Button variant="secondary">
                                <Trans id="common.cancel">Cancel</Trans>
                            </Button>
                        </AlertDialog.Cancel>
                        <AlertDialog.Action asChild>
                            <Button variant="danger" onClick={onConfirm}>
                                <Trans id="common.delete">Delete</Trans>
                            </Button>
                        </AlertDialog.Action>
                    </div>
                </AlertDialog.Content>
            </AlertDialog.Portal>
        </AlertDialog.Root>
    );
}
