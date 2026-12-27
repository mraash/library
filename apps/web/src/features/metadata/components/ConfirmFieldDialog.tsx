import type { MetadataField } from '@coorpus/rest-contract';
import { Plural, Trans } from '@lingui/react/macro';
import * as AlertDialog from '@radix-ui/react-alert-dialog';
import type { ReactElement } from 'react';

import { classNames } from '../../../lib/class-names';
import { Button } from '../../../ui/Button';
import overlayStyles from '../../../ui/Overlay.module.css';
import { type FieldRemoval, removalKind, removalLabel } from '../field-changes';
import styles from './ConfirmFieldDialog.module.css';

/** What is being confirmed, and for which fields. */
export interface PendingRemoval {
    /** At least one. */
    readonly fields: readonly MetadataField[];
    readonly removal: FieldRemoval;
}

interface ConfirmFieldDialogProps {
    /** Null while the dialog is closed. */
    readonly pending: PendingRemoval | null;
    readonly onClose: () => void;
    readonly onConfirm: (pending: PendingRemoval) => void;
}

/** Confirms before fields are deleted, disabled or blocked. */
export function ConfirmFieldDialog({
    pending,
    onClose,
    onConfirm,
}: ConfirmFieldDialogProps): ReactElement {
    return (
        <AlertDialog.Root
            open={pending !== null}
            onOpenChange={(next) => {
                if (!next) {
                    onClose();
                }
            }}
        >
            <AlertDialog.Portal>
                <AlertDialog.Overlay className={overlayStyles.scrim} />
                {pending === null ? null : (
                    <AlertDialog.Content
                        className={classNames(
                            overlayStyles.dialog,
                            overlayStyles.dialogNarrow,
                        )}
                    >
                        <AlertDialog.Title
                            className={overlayStyles.dialogTitle}
                        >
                            <RemovalTitle {...pending} />
                        </AlertDialog.Title>
                        <AlertDialog.Description className={styles.description}>
                            <RemovalDescription {...pending} />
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
                                        onConfirm(pending);
                                    }}
                                >
                                    {removalLabel(
                                        pending.fields,
                                        pending.removal,
                                    )}
                                </Button>
                            </AlertDialog.Action>
                        </div>
                    </AlertDialog.Content>
                )}
            </AlertDialog.Portal>
        </AlertDialog.Root>
    );
}

function RemovalTitle({ fields, removal }: PendingRemoval): ReactElement {
    const kind = removal === 'block' ? 'block' : removalKind(fields);
    const [first] = fields;

    if (fields.length === 1 && first !== undefined) {
        const fieldName = first.name;

        switch (kind) {
            case 'block':
                return (
                    <Trans id="field.block.title">
                        Block &ldquo;{fieldName}&rdquo;?
                    </Trans>
                );
            case 'disable':
                return (
                    <Trans id="field.disable.title">
                        Disable &ldquo;{fieldName}&rdquo;?
                    </Trans>
                );
            // One field is never both.
            case 'delete':
            case 'deleteAndDisable':
                return (
                    <Trans id="field.delete.title">
                        Delete &ldquo;{fieldName}&rdquo;?
                    </Trans>
                );
        }
    }

    switch (kind) {
        case 'block':
            return (
                <Plural
                    id="fields.block.title"
                    value={fields.length}
                    one="Block # field?"
                    other="Block # fields?"
                />
            );
        case 'disable':
            return (
                <Plural
                    id="fields.disable.title"
                    value={fields.length}
                    one="Disable # field?"
                    other="Disable # fields?"
                />
            );
        case 'delete':
            return (
                <Plural
                    id="fields.delete.title"
                    value={fields.length}
                    one="Delete # field?"
                    other="Delete # fields?"
                />
            );
        case 'deleteAndDisable':
            return (
                <Plural
                    id="fields.deleteAndDisable.title"
                    value={fields.length}
                    one="Delete and disable # field?"
                    other="Delete and disable # fields?"
                />
            );
    }
}

function RemovalDescription({ fields, removal }: PendingRemoval): ReactElement {
    if (fields.length === 1) {
        return removal === 'block' ? (
            <Trans id="field.block.valuesDeleted">
                Its values will be deleted from all books, and the field will be
                removed from new books.
            </Trans>
        ) : (
            <Trans id="field.valuesDeleted">
                Its values will be deleted from all books.
            </Trans>
        );
    }

    return removal === 'block' ? (
        <Trans id="fields.block.valuesDeleted">
            Their values will be deleted from all books, and the fields will be
            removed from new books.
        </Trans>
    ) : (
        <Trans id="fields.valuesDeleted">
            Their values will be deleted from all books.
        </Trans>
    );
}
