import {
    BULK_EDIT_OPERATIONS_BY_TYPE,
    type BulkEditChange,
    type BulkEditField,
    type BulkEditOperation,
} from '@coorpus/rest-contract';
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

const OPERATION_LABELS: Readonly<Record<BulkEditOperation, string>> = {
    set: 'Set to',
    clear: 'Clear',
    add: 'Add',
    remove: 'Remove',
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

    if (!parsed.ok) {
        return `${field.name}: ${parsed.message}`;
    }

    if (parsed.value === null) {
        return `${field.name}: enter a value`;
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
}

/** Changes metadata and organization fields on every selected e-book. */
export function BulkEditDialog({
    open,
    onOpenChange,
    fields,
    ids,
    initialField,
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
                        onDone={() => {
                            onOpenChange(false);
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
    readonly onDone: () => void;
}

function BulkEditForm({
    fields,
    ids,
    initialField,
    onDone,
}: BulkEditFormProps): ReactElement {
    const queryClient = useQueryClient();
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
                    ? 'A field no longer exists'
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
            onDone();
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
                    Edit {ids.length} e-book
                    {ids.length === 1 ? '' : 's'}
                </Dialog.Title>
                <Dialog.Close asChild>
                    <Button
                        variant="ghost"
                        size="small"
                        iconOnly
                        leadingIcon="close"
                        aria-label="Close"
                    />
                </Dialog.Close>
            </div>
            <Dialog.Description className={overlayStyles.dialogDescription}>
                Each change applies to every selected e-book.
            </Dialog.Description>
            <div className={styles.changes}>
                {changes.map((change, index) => {
                    const field = fieldOf(change.field);

                    return field === undefined ? null : (
                        <div key={change.field} className={styles.change}>
                            <Select
                                aria-label="Field"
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
                                aria-label="Change"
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
                                        {OPERATION_LABELS[operation]}
                                    </option>
                                ))}
                            </Select>
                            <Button
                                variant="ghost"
                                size="small"
                                iconOnly
                                leadingIcon="close"
                                aria-label="Remove change"
                                title="Remove change"
                                onClick={() => {
                                    setChanges(
                                        changes.filter((_, at) => at !== index),
                                    );
                                }}
                            />
                            {change.operation === 'clear' ? null : (
                                <div className={styles.value}>
                                    <FieldValueInput
                                        aria-label={`${field.name} value`}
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
                    Add change
                </Button>
            </div>
            {error === null ? null : (
                <p role="alert" className={styles.error}>
                    {error}
                </p>
            )}
            <div className={overlayStyles.dialogFooter}>
                <Dialog.Close asChild>
                    <Button variant="secondary">Cancel</Button>
                </Dialog.Close>
                <Button
                    disabled={saving || changes.length === 0}
                    onClick={() => {
                        void apply();
                    }}
                >
                    Apply
                </Button>
            </div>
        </>
    );
}
