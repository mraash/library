import {
    BULK_EDIT_OPERATIONS_BY_TYPE,
    type BulkEditChange,
    type BulkEditField,
    type BulkEditOperation,
} from '@coorpus/rest-contract';
import { i18n, type MessageDescriptor } from '@lingui/core';
import { msg, t } from '@lingui/core/macro';
import { Plural, Trans, useLingui } from '@lingui/react/macro';
import * as Dialog from '@radix-ui/react-dialog';
import { useQueryClient } from '@tanstack/react-query';
import { type ReactElement, useState } from 'react';

import { toFormError } from '../../../lib/forms';
import { Button } from '../../../ui/Button';
import overlayStyles from '../../../ui/Overlay.module.css';
import { Select } from '../../../ui/Select';
import { sessionStore } from '../../auth/session.store';
import { FieldValueInput } from '../../metadata/components/FieldValueInput';
import {
    type DraftValue,
    emptyDraft,
    parseDraft,
} from '../../metadata/field-values';
import { METADATA_FIELDS_QUERY_KEY } from '../../metadata/metadata.queries';
import { invalidateOrganization } from '../../organization/organization.queries';
import type { CatalogField } from '../catalog';
import { bulkEditEbooks } from '../ebook.api';
import styles from './BulkEditDialog.module.css';

/** A change being edited: the value as its input holds it. */
interface DraftChange {
    readonly field: BulkEditField;
    readonly operation: BulkEditOperation;
    readonly value: DraftValue;
}

const OPERATION_LABELS: Readonly<Record<BulkEditOperation, MessageDescriptor>> =
    {
        set: msg({ id: 'bulkEdit.operation.set', message: 'Set to' }),
        clear: msg({ id: 'bulkEdit.operation.clear', message: 'Clear' }),
        add: msg({ id: 'bulkEdit.operation.add', message: 'Add' }),
        remove: msg({ id: 'bulkEdit.operation.remove', message: 'Remove' }),
    };

/** Every e-book has a title, so the title can be set but not cleared. */
function operationsFor(field: CatalogField): readonly BulkEditOperation[] {
    const operations = BULK_EDIT_OPERATIONS_BY_TYPE[field.type];

    return field.key === 'title'
        ? operations.filter((operation) => operation !== 'clear')
        : operations;
}

function newChange(field: CatalogField): DraftChange {
    return {
        field: field.key,
        operation: operationsFor(field)[0] ?? 'set',
        value: emptyDraft(field.type),
    };
}

/** The change as the API takes it, or a message saying what is missing. */
function toChange(
    draft: DraftChange,
    field: CatalogField,
): BulkEditChange | string {
    if (draft.operation === 'clear') {
        return { field: draft.field, operation: 'clear' };
    }

    const parsed = parseDraft(field.type, draft.value);

    const fieldName = field.name;

    if (!parsed.ok) {
        const problem = parsed.message;

        return t({
            id: 'bulkEdit.error.invalidValue',
            message: `${fieldName}: ${problem}`,
        });
    }

    if (parsed.value === null) {
        return t({
            id: 'bulkEdit.error.missingValue',
            message: `${fieldName}: enter a value`,
        });
    }

    return {
        field: draft.field,
        operation: draft.operation,
        value:
            typeof parsed.value === 'object' ? [...parsed.value] : parsed.value,
    };
}

interface BulkEditDialogProps {
    readonly open: boolean;
    readonly onOpenChange: (open: boolean) => void;
    readonly fields: readonly CatalogField[];
    readonly ids: readonly string[];
    /** The field the first change starts on; absent, any but the title. */
    readonly initialField?: BulkEditField | undefined;
    /** Called with the changes once they are saved. */
    readonly onSaved: (changes: readonly BulkEditChange[]) => void;
}

/** Changes metadata and organization fields on every selected book. */
export function BulkEditDialog({
    open,
    onOpenChange,
    fields,
    ids,
    initialField,
    onSaved,
}: BulkEditDialogProps): ReactElement {
    return (
        <Dialog.Root open={open} onOpenChange={onOpenChange}>
            <Dialog.Portal>
                <Dialog.Overlay className={overlayStyles.scrim} />
                <Dialog.Content className={overlayStyles.dialog}>
                    {/* Mounted on every opening, so each starts afresh. */}
                    <BulkEditForm
                        fields={fields}
                        ids={ids}
                        initialField={initialField}
                        onDone={(changes) => {
                            onOpenChange(false);
                            onSaved(changes);
                        }}
                    />
                </Dialog.Content>
            </Dialog.Portal>
        </Dialog.Root>
    );
}

interface BulkEditFormProps {
    readonly fields: readonly CatalogField[];
    readonly ids: readonly string[];
    readonly initialField: BulkEditField | undefined;
    readonly onDone: (changes: readonly BulkEditChange[]) => void;
}

function BulkEditForm({
    fields,
    ids,
    initialField,
    onDone,
}: BulkEditFormProps): ReactElement {
    const queryClient = useQueryClient();
    const { t } = useLingui();
    // One title for many e-books is rarely wanted; start with another field.
    const [changes, setChanges] = useState<readonly DraftChange[]>(() => {
        const first =
            fields.find((field) =>
                initialField === undefined
                    ? field.key !== 'title'
                    : field.key === initialField,
            ) ?? fields[0];

        return first === undefined ? [] : [newChange(first)];
    });
    const [error, setError] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);

    const fieldOf = (key: BulkEditField): CatalogField | undefined =>
        fields.find((field) => field.key === key);
    const unusedField = fields.find(
        (field) => !changes.some((change) => change.field === field.key),
    );

    const replace = (index: number, change: DraftChange): void => {
        setChanges(changes.map((other, at) => (at === index ? change : other)));
    };

    const apply = async (): Promise<void> => {
        const request: BulkEditChange[] = [];

        for (const draft of changes) {
            const field = fieldOf(draft.field);
            const change =
                field === undefined
                    ? t({
                          id: 'bulkEdit.error.fieldGone',
                          message: 'A field no longer exists',
                      })
                    : toChange(draft, field);

            if (typeof change === 'string') {
                setError(change);

                return;
            }

            request.push(change);
        }

        setSaving(true);
        setError(null);

        try {
            await sessionStore.authorizedRequest((accessToken) =>
                bulkEditEbooks(
                    { ids: [...ids], changes: request },
                    accessToken,
                ),
            );
            await Promise.all([
                invalidateOrganization(queryClient),
                queryClient.invalidateQueries({
                    queryKey: METADATA_FIELDS_QUERY_KEY,
                }),
            ]);
            onDone(request);
        } catch (caught: unknown) {
            setError(toFormError(caught).message);
        } finally {
            setSaving(false);
        }
    };

    return (
        <>
            <div className={overlayStyles.dialogHeader}>
                <Dialog.Title className={overlayStyles.dialogTitle}>
                    <Plural
                        id="bulkEdit.title"
                        value={ids.length}
                        one="Edit # book"
                        other="Edit # books"
                    />
                </Dialog.Title>
                <Dialog.Close asChild>
                    <Button
                        variant="ghost"
                        size="small"
                        iconOnly
                        leadingIcon="close"
                        aria-label={t({ id: 'common.close', message: 'Close' })}
                    />
                </Dialog.Close>
            </div>
            <Dialog.Description className={overlayStyles.dialogDescription}>
                <Trans id="bulkEdit.description">
                    Each change applies to every selected book.
                </Trans>
            </Dialog.Description>
            <div className={styles.changes}>
                {changes.map((change, index) => {
                    const field = fieldOf(change.field);

                    return field === undefined ? null : (
                        <div key={change.field} className={styles.change}>
                            <Select
                                aria-label={t({
                                    id: 'common.field',
                                    message: 'Field',
                                })}
                                value={change.field}
                                onChange={(event) => {
                                    const next = fieldOf(
                                        event.target.value as BulkEditField,
                                    );

                                    if (next !== undefined) {
                                        replace(index, newChange(next));
                                    }
                                }}
                            >
                                {fields.map((option) => (
                                    <option
                                        key={option.key}
                                        value={option.key}
                                        disabled={
                                            option.key !== change.field &&
                                            changes.some(
                                                (other) =>
                                                    other.field === option.key,
                                            )
                                        }
                                    >
                                        {option.name}
                                    </option>
                                ))}
                            </Select>
                            <Select
                                aria-label={t({
                                    id: 'bulkEdit.operationLabel',
                                    message: 'Change',
                                })}
                                value={change.operation}
                                onChange={(event) => {
                                    replace(index, {
                                        ...change,
                                        operation: event.target
                                            .value as BulkEditOperation,
                                    });
                                }}
                            >
                                {operationsFor(field).map((operation) => (
                                    <option key={operation} value={operation}>
                                        {i18n._(OPERATION_LABELS[operation])}
                                    </option>
                                ))}
                            </Select>
                            <Button
                                variant="ghost"
                                size="small"
                                iconOnly
                                leadingIcon="close"
                                aria-label={t({
                                    id: 'bulkEdit.removeChange',
                                    message: 'Remove change',
                                })}
                                title={t({
                                    id: 'bulkEdit.removeChange',
                                    message: 'Remove change',
                                })}
                                onClick={() => {
                                    setChanges(
                                        changes.filter((_, at) => at !== index),
                                    );
                                }}
                            />
                            {change.operation === 'clear' ? null : (
                                <div className={styles.value}>
                                    <FieldValueInput
                                        aria-label={t({
                                            id: 'bulkEdit.valueLabel',
                                            message: `${field.name} value`,
                                        })}
                                        field={field}
                                        value={change.value}
                                        onChange={(value) => {
                                            replace(index, {
                                                ...change,
                                                value,
                                            });
                                        }}
                                    />
                                </div>
                            )}
                        </div>
                    );
                })}
                <Button
                    variant="ghost"
                    size="small"
                    leadingIcon="add"
                    className={styles.addChange}
                    disabled={unusedField === undefined}
                    onClick={() => {
                        if (unusedField !== undefined) {
                            setChanges([...changes, newChange(unusedField)]);
                        }
                    }}
                >
                    <Trans id="bulkEdit.addChange">Add change</Trans>
                </Button>
            </div>
            {error === null ? null : (
                <p role="alert" className={styles.error}>
                    {error}
                </p>
            )}
            <div className={overlayStyles.dialogFooter}>
                <Dialog.Close asChild>
                    <Button variant="secondary">
                        <Trans id="common.cancel">Cancel</Trans>
                    </Button>
                </Dialog.Close>
                <Button
                    disabled={saving || changes.length === 0}
                    onClick={() => {
                        void apply();
                    }}
                >
                    <Trans id="common.apply">Apply</Trans>
                </Button>
            </div>
        </>
    );
}
