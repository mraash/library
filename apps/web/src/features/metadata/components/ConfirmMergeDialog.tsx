import { Trans } from '@lingui/react/macro';
import * as AlertDialog from '@radix-ui/react-alert-dialog';
import type { ReactElement } from 'react';

import { classNames } from '../../../lib/class-names';
import { Button } from '../../../ui/Button';
import overlayStyles from '../../../ui/Overlay.module.css';

interface ConfirmMergeDialogProps {
    readonly value: string;
    /** The taken name the value is to get; null keeps the dialog closed. */
    readonly newValue: string | null;
    readonly onClose: () => void;
    readonly onConfirm: () => void;
}

/** Confirms before two values of a field become one. */
export function ConfirmMergeDialog({
    value,
    newValue,
    onClose,
    onConfirm,
}: ConfirmMergeDialogProps): ReactElement {
    return (
        <AlertDialog.Root
            open={newValue !== null}
            onOpenChange={(next) => {
                if (!next) {
                    onClose();
                }
            }}
        >
            <AlertDialog.Portal>
                <AlertDialog.Overlay
                    className={classNames(
                        overlayStyles.scrim,
                        overlayStyles.scrimNested,
                    )}
                />
                <AlertDialog.Content
                    className={classNames(
                        overlayStyles.dialog,
                        overlayStyles.dialogNarrow,
                    )}
                    aria-describedby={undefined}
                >
                    <AlertDialog.Title className={overlayStyles.dialogTitle}>
                        <Trans id="field.value.merge.title">
                            Merge &ldquo;{value}&rdquo; with &ldquo;{newValue}
                            &rdquo;?
                        </Trans>
                    </AlertDialog.Title>
                    <div className={overlayStyles.dialogFooter}>
                        <AlertDialog.Cancel asChild>
                            <Button variant="secondary">
                                <Trans id="common.cancel">Cancel</Trans>
                            </Button>
                        </AlertDialog.Cancel>
                        <AlertDialog.Action asChild>
                            <Button variant="danger" onClick={onConfirm}>
                                <Trans id="field.value.merge">Merge</Trans>
                            </Button>
                        </AlertDialog.Action>
                    </div>
                </AlertDialog.Content>
            </AlertDialog.Portal>
        </AlertDialog.Root>
    );
}
