import type { MetadataField } from '@coorpus/rest-contract';
import { Plural, Trans } from '@lingui/react/macro';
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
    const fieldName = field?.name;
    const ebookCount = field?.ebookCount ?? 0;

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
                        <Trans id="field.delete.title">
                            Delete &ldquo;{fieldName}&rdquo;?
                        </Trans>
                    </AlertDialog.Title>
                    <AlertDialog.Description
                        className={overlayStyles.dialogDescription}
                    >
                        {ebookCount === 0 ? (
                            <Trans id="field.delete.noValues">
                                No book has a value in this field. This cannot
                                be undone.
                            </Trans>
                        ) : (
                            <Plural
                                id="field.delete.valuesRemoved"
                                value={ebookCount}
                                one="Its value is removed from # book. This cannot be undone."
                                other="Its value is removed from # books. This cannot be undone."
                            />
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
                                    if (field !== null) {
                                        onConfirm(field);
                                    }
                                }}
                            >
                                <Trans id="common.delete">Delete</Trans>
                            </Button>
                        </AlertDialog.Action>
                    </div>
                </AlertDialog.Content>
            </AlertDialog.Portal>
        </AlertDialog.Root>
    );
}
