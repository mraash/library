import * as AlertDialog from '@radix-ui/react-alert-dialog';
import type { ReactElement } from 'react';

import { classNames } from '../../../lib/class-names';
import { Button } from '../../../ui/Button';
import overlayStyles from '../../../ui/Overlay.module.css';

interface DeleteEbookDialogProps {
    readonly open: boolean;
    readonly onOpenChange: (open: boolean) => void;
    readonly title: string;
    readonly onConfirm: () => void;
}

/** Confirms before the e-book is deleted. */
export function DeleteEbookDialog({
    open,
    onOpenChange,
    title,
    onConfirm,
}: DeleteEbookDialogProps): ReactElement {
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
                    <AlertDialog.Title className={overlayStyles.dialogTitle}>
                        Delete &ldquo;{title}&rdquo;?
                    </AlertDialog.Title>
                    <AlertDialog.Description
                        className={overlayStyles.dialogDescription}
                    >
                        This removes the e-book and its file. This cannot be
                        undone.
                    </AlertDialog.Description>
                    <div className={overlayStyles.dialogFooter}>
                        <AlertDialog.Cancel asChild>
                            <Button variant="secondary">Cancel</Button>
                        </AlertDialog.Cancel>
                        <AlertDialog.Action asChild>
                            <Button onClick={onConfirm}>Delete</Button>
                        </AlertDialog.Action>
                    </div>
                </AlertDialog.Content>
            </AlertDialog.Portal>
        </AlertDialog.Root>
    );
}
