import type { ListedValue, MetadataField } from '@coorpus/rest-contract';
import { Trans, useLingui } from '@lingui/react/macro';
import * as Dialog from '@radix-ui/react-dialog';
import { type ReactElement, useId, useState } from 'react';

import { toFormError } from '../../../lib/forms';
import { Button } from '../../../ui/Button';
import { Field } from '../../../ui/Field';
import overlayStyles from '../../../ui/Overlay.module.css';
import {
    type DraftValue,
    formatListedValue,
    parseListedDraft,
    toDraft,
} from '../field-values';
import { useReplaceValue } from '../use-replace-value';
import { ConfirmMergeDialog } from './ConfirmMergeDialog';
import { FieldValueInput } from './FieldValueInput';

interface EditSingleValueFormProps {
    readonly field: MetadataField;
    readonly value: ListedValue;
    readonly onDone: () => void;
}

/** Edits a value of a field that is neither a select nor a list. */
export function EditSingleValueForm({
    field,
    value,
    onDone,
}: EditSingleValueFormProps): ReactElement {
    const { t } = useLingui();
    const formId = useId();
    const inputId = useId();
    const replaceValue = useReplaceValue(field);
    const [draft, setDraft] = useState<DraftValue>(() =>
        toDraft(field.type, value),
    );
    const [error, setError] = useState<string | undefined>(undefined);
    const [saving, setSaving] = useState(false);
    /** The taken value the user is asked to merge with; null while not. */
    const [mergedValue, setMergedValue] = useState<ListedValue | null>(null);

    const save = async (merge: boolean): Promise<void> => {
        const parsed = parseListedDraft(field, draft);

        if (!parsed.ok) {
            setError(parsed.message);

            return;
        }

        setError(undefined);
        setSaving(true);

        try {
            const outcome = await replaceValue({
                value,
                newValue: parsed.value,
                aliases: [],
                merge,
            });

            if (outcome === 'taken') {
                setMergedValue(parsed.value);
            } else {
                onDone();
            }
        } catch (caught: unknown) {
            setError(toFormError(caught).message);
        } finally {
            setSaving(false);
        }
    };

    return (
        <>
            <form
                id={formId}
                noValidate
                onSubmit={(event) => {
                    event.preventDefault();
                    void save(false);
                }}
            >
                <Field
                    id={inputId}
                    label={t({ id: 'common.value', message: 'Value' })}
                    error={error}
                >
                    <FieldValueInput
                        id={inputId}
                        field={field}
                        value={draft}
                        invalid={error !== undefined}
                        onChange={setDraft}
                    />
                </Field>
            </form>
            <div className={overlayStyles.dialogFooter}>
                <Dialog.Close asChild>
                    <Button variant="secondary">
                        <Trans id="common.cancel">Cancel</Trans>
                    </Button>
                </Dialog.Close>
                <Button type="submit" form={formId} disabled={saving}>
                    <Trans id="common.save">Save</Trans>
                </Button>
            </div>
            <ConfirmMergeDialog
                value={formatListedValue(field, value)}
                newValue={
                    mergedValue === null
                        ? null
                        : formatListedValue(field, mergedValue)
                }
                onClose={() => {
                    setMergedValue(null);
                }}
                onConfirm={() => {
                    void save(true);
                }}
            />
        </>
    );
}
