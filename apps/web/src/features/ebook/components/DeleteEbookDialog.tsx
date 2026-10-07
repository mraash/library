import * as AlertDialog from '@radix-ui/react-alert-dialog';
import type { ReactElement, ReactNode } from 'react';

import { Button } from '../../../ui/Button';
import styles from './DeleteEbookDialog.module.css';

interface DeleteEbookDialogProps {
    readonly title: string;
    readonly onConfirm: () => void;
    readonly children: ReactNode;
}

/** Wraps its trigger child; confirms before the e-book is deleted. */
export function DeleteEbookDialog({
    title,
    onConfirm,
    children,
}: DeleteEbookDialogProps): ReactElement {
    return (
        <AlertDialog.Root>
            <AlertDialog.Trigger asChild>{children}</AlertDialog.Trigger>
            <AlertDialog.Portal>
                <AlertDialog.Overlay className={styles.overlay} />
                <AlertDialog.Content className={styles.content}>
                    <AlertDialog.Title className={styles.title}>
                        Delete &ldquo;{title}&rdquo;?
                    </AlertDialog.Title>
                    <AlertDialog.Description className={styles.description}>
                        This removes the e-book and its file. This cannot be
                        undone.
                    </AlertDialog.Description>
                    <div className={styles.actions}>
                        <AlertDialog.Cancel asChild>
                            <Button variant="secondary">Cancel</Button>
                        </AlertDialog.Cancel>
                        <AlertDialog.Action asChild>
                            <Button variant="primary" onClick={onConfirm}>
                                Delete
                            </Button>
                        </AlertDialog.Action>
                    </div>
                </AlertDialog.Content>
            </AlertDialog.Portal>
        </AlertDialog.Root>
    );
}
