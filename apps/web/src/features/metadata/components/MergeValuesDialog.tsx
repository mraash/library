import type { MetadataField, MetadataFieldValue } from '@coorpus/rest-contract';
import { Plural, Trans, useLingui } from '@lingui/react/macro';
import * as Dialog from '@radix-ui/react-dialog';
import { useQueryClient } from '@tanstack/react-query';
import { type ReactElement, useId, useState } from 'react';

import { classNames } from '../../../lib/class-names';
import { toFormError } from '../../../lib/forms';
import { Button } from '../../../ui/Button';
import { Field } from '../../../ui/Field';
import overlayStyles from '../../../ui/Overlay.module.css';
import { Select } from '../../../ui/Select';
import { sessionStore } from '../../auth/session.store';
import { formatListedValue, mostUsedValue } from '../field-values';
import { mergeFieldValues } from '../metadata.api';
import { METADATA_FIELDS_QUERY_KEY } from '../metadata.queries';
import styles from './FieldDialog.module.css';

interface MergeValuesDialogProps {
    readonly field: MetadataField;
    /** The values to merge, at least two; null while the dialog is closed. */
    readonly items: readonly MetadataFieldValue[] | null;
    readonly onClose: () => void;
    /** Called once the values are merged. */
    readonly onMerged: () => void;
}

/** Asks which of the values stays, and makes the others one with it. */
export function MergeValuesDialog({
    field,
    items,
    onClose,
    onMerged,
}: MergeValuesDialogProps): ReactElement {
    return (
        <Dialog.Root
            open={items !== null}
            onOpenChange={(next) => {
                if (!next) {
                    onClose();
                }
            }}
        >
            <Dialog.Portal>
                <Dialog.Overlay className={overlayStyles.scrim} />
                <Dialog.Content
                    className={classNames(
                        overlayStyles.dialog,
                        overlayStyles.dialogNarrow,
                    )}
                    aria-describedby={undefined}
                >
                    {/* Mounted on every opening, so each starts afresh. */}
                    {items === null ? null : (
                        <MergeValuesForm
                            field={field}
                            items={items}
                            onDone={() => {
                                onClose();
                                onMerged();
                            }}
                        />
                    )}
                </Dialog.Content>
            </Dialog.Portal>
        </Dialog.Root>
    );
}

function MergeValuesForm({
    field,
    items,
    onDone,
}: {
    readonly field: MetadataField;
    readonly items: readonly MetadataFieldValue[];
    readonly onDone: () => void;
}): ReactElement {
    const queryClient = useQueryClient();
    const targetId = useId();
    const { t } = useLingui();
    const [target, setTarget] = useState(() => mostUsedValue(items));
    const [error, setError] = useState<string | null>(null);
    const [merging, setMerging] = useState(false);

    const merge = async (): Promise<void> => {
        setMerging(true);
        setError(null);

        try {
            await sessionStore.authorizedRequest((accessToken) =>
                mergeFieldValues(
                    field.key,
                    {
                        values: items
                            .map((item) => String(item.value))
                            .filter((value) => value !== target),
                        target,
                    },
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
            setMerging(false);
        }
    };

    return (
        <>
            <Dialog.Title className={overlayStyles.dialogTitle}>
                <Plural
                    id="field.values.merge.title"
                    value={items.length}
                    one="Merge # value"
                    other="Merge # values"
                />
            </Dialog.Title>
            <Field
                id={targetId}
                label={t({ id: 'field.values.merge.keep', message: 'Keep' })}
            >
                <Select
                    id={targetId}
                    value={target}
                    options={items.map((item) => ({
                        value: String(item.value),
                        label: formatListedValue(field, item.value),
                    }))}
                    onChange={setTarget}
                />
            </Field>
            {error === null ? null : (
                <p role="alert" className={styles.error}>
                    {error}
                </p>
            )}
            <div className={overlayStyles.dialogFooter}>
                <Dialog.Close asChild>
                    <Button variant="secondary" disabled={merging}>
                        <Trans id="common.cancel">Cancel</Trans>
                    </Button>
                </Dialog.Close>
                <Button
                    variant="danger"
                    disabled={merging}
                    onClick={() => {
                        void merge();
                    }}
                >
                    <Trans id="field.value.merge">Merge</Trans>
                </Button>
            </div>
        </>
    );
}
