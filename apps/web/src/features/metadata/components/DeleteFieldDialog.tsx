import type { MetadataField } from '@coorpus/rest-contract';
import * as AlertDialog from '@radix-ui/react-alert-dialog';
import type { ReactElement } from 'react';

import { classNames } from '../../../lib/class-names';
import { Button } from '../../../ui/Button';
import overlayStyles from '../../../ui/Overlay.module.css';

interface DeleteFieldDialogProps {
    readonly field: MetadataField | null;
    readonly onClose: () => void;
    readonly onConfirm: (field: MetadataField) => void;
}

/** Confirms before a custom field and all its values are deleted. */
export function DeleteFieldDialog({
    field,
    onClose,
    onConfirm,
}: DeleteFieldDialogProps): ReactElement {
    return (
        <AlertDialog.Root
            open={field !== null}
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
                        Delete &ldquo;{field?.name}&rdquo;?
                    </AlertDialog.Title>
                    <AlertDialog.Description
                        className={overlayStyles.dialogDescription}
                    >
                        {field === null || field.ebookCount === 0
                            ? 'No e-book has a value in this field.'
                            : `Its value is removed from ${String(field.ebookCount)} e-book${field.ebookCount === 1 ? '' : 's'}.`}{' '}
                        This cannot be undone.
                    </AlertDialog.Description>
                    <div className={overlayStyles.dialogFooter}>
                        <AlertDialog.Cancel asChild>
                            <Button variant="secondary">Cancel</Button>
                        </AlertDialog.Cancel>
                        <AlertDialog.Action asChild>
                            <Button
                                onClick={() => {
                                    if (field !== null) {
                                        onConfirm(field);
                                    }
                                }}
                            >
                                Delete
                            </Button>
                        </AlertDialog.Action>
                    </div>
                </AlertDialog.Content>
            </AlertDialog.Portal>
        </AlertDialog.Root>
    );
}
