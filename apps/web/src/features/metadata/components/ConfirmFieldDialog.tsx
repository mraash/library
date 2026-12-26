import { Trans } from '@lingui/react/macro';
import * as AlertDialog from '@radix-ui/react-alert-dialog';
import type { ReactElement } from 'react';

import { classNames } from '../../../lib/class-names';
import { Button } from '../../../ui/Button';
import overlayStyles from '../../../ui/Overlay.module.css';
import styles from './ConfirmFieldDialog.module.css';

/** What takes a field out of use and deletes all its values. */
export type FieldRemoval = 'delete' | 'disable' | 'block';

interface ConfirmFieldDialogProps {
    readonly fieldName: string;
    /** What is being confirmed; null while the dialog is closed. */
    readonly removal: FieldRemoval | null;
    readonly onClose: () => void;
    readonly onConfirm: (removal: FieldRemoval) => void;
}

/** Confirms before a field is deleted, disabled or blocked. */
export function ConfirmFieldDialog({
    fieldName,
    removal,
    onClose,
    onConfirm,
}: ConfirmFieldDialogProps): ReactElement {
    return (
        <AlertDialog.Root
            open={removal !== null}
            onOpenChange={(next) => {
                if (!next) {
                    onClose();
                }
            }}
        >
            <AlertDialog.Portal>
                <AlertDialog.Overlay className={overlayStyles.scrim} />
                {removal === null ? null : (
                    <AlertDialog.Content
                        className={classNames(
                            overlayStyles.dialog,
                            overlayStyles.dialogNarrow,
                        )}
                    >
                        <AlertDialog.Title
                            className={overlayStyles.dialogTitle}
                        >
                            <RemovalTitle
                                removal={removal}
                                fieldName={fieldName}
                            />
                        </AlertDialog.Title>
                        <AlertDialog.Description className={styles.description}>
                            {removal === 'block' ? (
                                <Trans id="field.block.valuesDeleted">
                                    Its values will be deleted from all books,
                                    and the field will be removed from new
                                    books.
                                </Trans>
                            ) : (
                                <Trans id="field.valuesDeleted">
                                    Its values will be deleted from all books.
                                </Trans>
                            )}
                        </AlertDialog.Description>
                        <div className={overlayStyles.dialogFooter}>
                            <AlertDialog.Cancel asChild>
                                <Button variant="secondary">
                                    <Trans id="common.cancel">Cancel</Trans>
                                </Button>
                            </AlertDialog.Cancel>
                            <AlertDialog.Action asChild>
                                <Button
                                    variant="danger"
                                    onClick={() => {
                                        onConfirm(removal);
                                    }}
                                >
                                    <RemovalName removal={removal} />
                                </Button>
                            </AlertDialog.Action>
                        </div>
                    </AlertDialog.Content>
                )}
            </AlertDialog.Portal>
        </AlertDialog.Root>
    );
}

function RemovalTitle({
    removal,
    fieldName,
}: {
    readonly removal: FieldRemoval;
    readonly fieldName: string;
}): ReactElement {
    switch (removal) {
        case 'delete':
            return (
                <Trans id="field.delete.title">
                    Delete &ldquo;{fieldName}&rdquo;?
                </Trans>
            );
        case 'disable':
            return (
                <Trans id="field.disable.title">
                    Disable &ldquo;{fieldName}&rdquo;?
                </Trans>
            );
        case 'block':
            return (
                <Trans id="field.block.title">
                    Block &ldquo;{fieldName}&rdquo;?
                </Trans>
            );
    }
}

function RemovalName({
    removal,
}: {
    readonly removal: FieldRemoval;
}): ReactElement {
    switch (removal) {
        case 'delete':
            return <Trans id="common.delete">Delete</Trans>;
        case 'disable':
            return <Trans id="field.disable">Disable</Trans>;
        case 'block':
            return <Trans id="field.block">Block</Trans>;
    }
}
