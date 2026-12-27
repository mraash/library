import type { MetadataField } from '@coorpus/rest-contract';
import { Trans, useLingui } from '@lingui/react/macro';
import { type ReactElement, useState } from 'react';

import type { SelectMode } from '../../../lib/use-select-mode';
import { Table, type TableColumn, type TableGroup } from '../../../ui/Table';
import { EbookCount } from '../../ebook/components/EbookCount';
import {
    activationLabel,
    canChangeField,
    type FieldChange,
    type FieldRemoval,
    removalLabel,
} from '../field-changes';
import { fieldTypeName } from '../field-values';
import { isMetadataField, type ListedField } from '../listed-field';
import { useFieldChanges } from '../use-field-changes';
import { ConfirmFieldDialog, type PendingRemoval } from './ConfirmFieldDialog';
import { EditFieldDialog } from './EditFieldDialog';
import { FieldLink } from './FieldLink';
import { FieldSelectionBar } from './FieldSelectionBar';
import styles from './FieldTable.module.css';
import { RowActionButton } from './RowActionButton';
import { SelectionRow } from './SelectionRow';

interface FieldTableProps {
    readonly globalFields: readonly ListedField[];
    readonly localFields: readonly ListedField[];
    readonly disabledFields: readonly ListedField[];
    readonly blockedFields: readonly ListedField[];
    readonly selectMode: SelectMode;
}

/**
 * The fields with how many e-books have a value in each: the global ones
 * first, then the local, the disabled and the blocked ones. With global fields
 * only, the table is not divided. Every field but the category and status has
 * its actions in its row, and in select mode those on several fields are above.
 */
export function FieldTable({
    globalFields,
    localFields,
    disabledFields,
    blockedFields,
    selectMode,
}: FieldTableProps): ReactElement {
    const { t } = useLingui();
    const [error, setError] = useState<string | null>(null);
    const { saving, apply } = useFieldChanges(setError);
    /** The field being edited. */
    const [edited, setEdited] = useState<MetadataField | null>(null);
    const [pending, setPending] = useState<PendingRemoval | null>(null);
    const { selecting, selected, setSelecting } = selectMode;
    const selectedFields = [
        ...globalFields,
        ...localFields,
        ...disabledFields,
        ...blockedFields,
    ]
        .filter(isMetadataField)
        .filter((field) => selected.has(field.key));

    const changeSelected = (change: FieldChange): void => {
        if (change === 'remove' || change === 'block') {
            setPending({ fields: selectedFields, removal: change });
        } else {
            void apply(selectedFields, change, () => {
                setSelecting(false);
            });
        }
    };

    const removalButton = (
        field: MetadataField,
        removal: FieldRemoval,
    ): ReactElement => (
        <RowActionButton
            icon={
                removal === 'block'
                    ? 'block'
                    : field.isCustom
                      ? 'delete'
                      : 'toggle_off'
            }
            label={removalLabel([field], removal)}
            disabled={saving || !canChangeField(field, removal)}
            onClick={() => {
                setPending({ fields: [field], removal });
            }}
        />
    );

    const activationButton = (field: MetadataField): ReactElement => (
        <RowActionButton
            icon="check_circle"
            label={activationLabel([field])}
            disabled={saving}
            onClick={() => {
                void apply([field], 'activate');
            }}
        />
    );

    const columns: readonly TableColumn<ListedField>[] = [
        {
            kind: 'content',
            key: 'name',
            heading: <Trans id="common.name">Name</Trans>,
            fill: true,
            tone: 'strong',
            cell: (field) =>
                // In select mode a click on the name selects the field.
                selecting && isMetadataField(field) ? (
                    field.name
                ) : (
                    <FieldLink fieldKey={field.key} className={styles.link}>
                        {field.name}
                    </FieldLink>
                ),
        },
        {
            kind: 'content',
            key: 'type',
            heading: <Trans id="common.type">Type</Trans>,
            tone: 'muted',
            wideOnly: true,
            cell: (field) => fieldTypeName(field.type),
        },
        {
            kind: 'content',
            key: 'ebooks',
            heading: <Trans id="common.ebooks">Books</Trans>,
            numeric: true,
            cell: (field) => (
                <EbookCount
                    count={field.ebookCount}
                    name={field.name}
                    condition={{ field: field.key, operator: 'isNotEmpty' }}
                />
            ),
        },
        {
            kind: 'actions',
            key: 'actions',
            label: t({ id: 'common.actions', message: 'Actions' }),
            slots: [
                (field) =>
                    isMetadataField(field) && field.state === 'active' ? (
                        <RowActionButton
                            icon="edit"
                            label={t({ id: 'common.edit', message: 'Edit' })}
                            fullLabel={t({
                                id: 'common.editNamed',
                                message: `Edit ${field.name}`,
                            })}
                            disabled={saving}
                            onClick={() => {
                                setEdited(field);
                            }}
                        />
                    ) : null,
                (field) => {
                    if (!isMetadataField(field) || field.state === 'blocked') {
                        return null;
                    }

                    return field.state === 'disabled'
                        ? activationButton(field)
                        : removalButton(field, 'remove');
                },
                (field) => {
                    if (!isMetadataField(field) || field.state === 'disabled') {
                        return null;
                    }

                    return field.state === 'blocked'
                        ? activationButton(field)
                        : removalButton(field, 'block');
                },
            ],
        },
    ];

    const otherGroups = [
        {
            key: 'local',
            heading: <Trans id="fields.local">Only where filled in</Trans>,
            items: localFields,
        },
        {
            key: 'disabled',
            heading: <Trans id="fields.disabled">Disabled</Trans>,
            items: disabledFields,
        },
        {
            key: 'blocked',
            heading: <Trans id="fields.blocked">Blocked</Trans>,
            items: blockedFields,
        },
    ].filter((group) => group.items.length > 0);

    const globalGroup: TableGroup<ListedField> = {
        key: 'global',
        heading:
            otherGroups.length === 0 ? null : (
                <Trans id="fields.global">In all books</Trans>
            ),
        items: globalFields,
    };

    return (
        <>
            <SelectionRow>
                {selecting ? (
                    <FieldSelectionBar
                        fields={selectedFields}
                        saving={saving}
                        onChange={changeSelected}
                        onClose={() => {
                            setSelecting(false);
                        }}
                    />
                ) : null}
            </SelectionRow>
            {error === null ? null : (
                <p role="alert" className={styles.error}>
                    {error}
                </p>
            )}
            <Table
                columns={columns}
                groups={[globalGroup, ...otherGroups]}
                itemKey={(field) => field.key}
                selection={{
                    mode: selectMode,
                    canSelect: isMetadataField,
                }}
            />
            <EditFieldDialog
                field={edited}
                onClose={() => {
                    setEdited(null);
                }}
            />
            <ConfirmFieldDialog
                pending={pending}
                onClose={() => {
                    setPending(null);
                }}
                onConfirm={({ fields, removal }) => {
                    void apply(fields, removal, () => {
                        setSelecting(false);
                    });
                }}
            />
        </>
    );
}
