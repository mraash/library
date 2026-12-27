import type { MetadataField, MetadataFieldValue } from '@coorpus/rest-contract';
import { plural } from '@lingui/core/macro';
import { Trans, useLingui } from '@lingui/react/macro';
import * as AlertDialog from '@radix-ui/react-alert-dialog';
import { useQueryClient } from '@tanstack/react-query';
import { type ReactElement, useState } from 'react';

import { classNames } from '../../../lib/class-names';
import { toFormError } from '../../../lib/forms';
import { Button } from '../../../ui/Button';
import overlayStyles from '../../../ui/Overlay.module.css';
import { sessionStore } from '../../auth/session.store';
import { formatListedValue } from '../field-values';
import { deleteFieldValues } from '../metadata.api';
import { METADATA_FIELDS_QUERY_KEY } from '../metadata.queries';
import styles from './FieldDialog.module.css';

interface DeleteValuesDialogProps {
    readonly field: MetadataField;
    /** The values to delete, at least one; null while the dialog is closed. */
    readonly items: readonly MetadataFieldValue[] | null;
    readonly onClose: () => void;
    /** Called once the values are deleted. */
    readonly onDeleted: () => void;
}

/** Confirms before values of a field are deleted, and deletes them. */
export function DeleteValuesDialog({
    field,
    items,
    onClose,
    onDeleted,
}: DeleteValuesDialogProps): ReactElement {
    return (
        <AlertDialog.Root
            open={items !== null}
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
                    aria-describedby={undefined}
                >
                    {/* Mounted on every opening, so each starts afresh. */}
                    {items === null ? null : (
                        <DeleteValuesConfirmation
                            field={field}
                            items={items}
                            onDone={() => {
                                onClose();
                                onDeleted();
                            }}
                        />
                    )}
                </AlertDialog.Content>
            </AlertDialog.Portal>
        </AlertDialog.Root>
    );
}

function DeleteValuesConfirmation({
    field,
    items,
    onDone,
}: {
    readonly field: MetadataField;
    readonly items: readonly MetadataFieldValue[];
    readonly onDone: () => void;
}): ReactElement {
    const queryClient = useQueryClient();
    const [error, setError] = useState<string | null>(null);
    const [deleting, setDeleting] = useState(false);

    const remove = async (): Promise<void> => {
        setDeleting(true);
        setError(null);

        try {
            await sessionStore.authorizedRequest((accessToken) =>
                deleteFieldValues(
                    field.key,
                    { values: items.map((item) => item.value) },
                    accessToken,
                ),
            );
            await Promise.all([
                queryClient.invalidateQueries({
                    queryKey: METADATA_FIELDS_QUERY_KEY,
                }),
                queryClient.invalidateQueries({ queryKey: ['ebooks'] }),
            ]);
            onDone();
        } catch (caught: unknown) {
            setError(toFormError(caught).message);
            setDeleting(false);
        }
    };

    return (
        <>
            <AlertDialog.Title className={overlayStyles.dialogTitle}>
                <DeletionTitle field={field} items={items} />
            </AlertDialog.Title>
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

/** Says when the values are deleted from books, not just from the list. */
function DeletionTitle({
    field,
    items,
}: {
    readonly field: MetadataField;
    readonly items: readonly MetadataFieldValue[];
}): string {
    const { t } = useLingui();
    const [first] = items;

    if (items.length === 1 && first !== undefined) {
        const name = formatListedValue(field, first.value);
        const { ebookCount } = first;

        return ebookCount === 0
            ? t({
                  id: 'organization.delete.title',
                  message: `Delete “${name}”?`,
              })
            : t({
                  id: 'field.value.delete.title',
                  message: plural(ebookCount, {
                      one: `Delete “${name}” from # book?`,
                      other: `Delete “${name}” from # books?`,
                  }),
              });
    }

    const { length: count } = items;

    return items.every((item) => item.ebookCount === 0)
        ? t({
              id: 'field.values.delete.title',
              message: plural(count, {
                  one: 'Delete # value?',
                  other: 'Delete # values?',
              }),
          })
        : t({
              id: 'field.values.deleteFromBooks.title',
              message: plural(count, {
                  one: 'Delete # value from all books?',
                  other: 'Delete # values from all books?',
              }),
          });
}
