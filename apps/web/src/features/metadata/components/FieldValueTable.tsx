import {
    canChangeValues,
    canHaveAliases,
    hasNamedValues,
    type MetadataField,
    type MetadataFieldValue,
} from '@coorpus/rest-contract';
import { Trans, useLingui } from '@lingui/react/macro';
import { type ReactElement, useState } from 'react';

import type { SelectMode } from '../../../lib/use-select-mode';
import { Table, type TableColumn } from '../../../ui/Table';
import { EbookCount } from '../../ebook/components/EbookCount';
import { formatListedValue, isCountedIn, isListedWhole } from '../field-values';
import { DeleteValuesDialog } from './DeleteValuesDialog';
import { EditValueDialog } from './EditValueDialog';
import { MergeValuesDialog } from './MergeValuesDialog';
import { RowActionButton } from './RowActionButton';
import { SelectionRow } from './SelectionRow';
import { ValueSelectionBar } from './ValueSelectionBar';

interface FieldValueTableProps {
    readonly field: MetadataField;
    readonly values: readonly MetadataFieldValue[];
    readonly selectMode: SelectMode;
}

/**
 * The values of a field, each edited or deleted from its row; in select mode
 * several are deleted or merged at once.
 */
export function FieldValueTable({
    field,
    values,
    selectMode,
}: FieldValueTableProps): ReactElement {
    const { t } = useLingui();
    /** The value being edited. */
    const [edited, setEdited] = useState<MetadataFieldValue | null>(null);
    /** The values being deleted. */
    const [deleted, setDeleted] = useState<
        readonly MetadataFieldValue[] | null
    >(null);
    /** The values being merged. */
    const [merged, setMerged] = useState<readonly MetadataFieldValue[] | null>(
        null,
    );
    const { selecting, selected, setSelecting } = selectMode;
    const canChange = field.state === 'active' && canChangeValues(field.key);
    const selectedValues = values.filter((item) => selected.has(keyOf(item)));

    const endSelecting = (): void => {
        setSelecting(false);
    };

    const columns: readonly TableColumn<MetadataFieldValue>[] = [
        {
            kind: 'content',
            key: 'value',
            heading: <Trans id="common.value">Value</Trans>,
            fill: true,
            tone: 'strong',
            cell: (item) => formatListedValue(field, item.value),
        },
        ...(canHaveAliases(field.key, field.type)
            ? [
                  {
                      kind: 'content',
                      key: 'aliases',
                      heading: <Trans id="field.aliases">Aliases</Trans>,
                      fill: true,
                      tone: 'muted',
                      // A comma may be a part of an alias.
                      cell: (item) => item.aliases.join('; '),
                  } as const satisfies TableColumn<MetadataFieldValue>,
              ]
            : []),
        {
            kind: 'content',
            key: 'ebooks',
            heading: <Trans id="common.ebooks">Books</Trans>,
            numeric: true,
            cell: (item) => (
                <EbookCount
                    count={item.ebookCount}
                    name={formatListedValue(field, item.value)}
                    condition={{
                        field: field.key,
                        operator:
                            field.type === 'list' || field.type === 'longText'
                                ? 'contains'
                                : 'is',
                        value: item.value,
                    }}
                    isCounted={(ebook) => isCountedIn(ebook, field, item)}
                />
            ),
        },
        ...(canChange
            ? [
                  {
                      kind: 'actions',
                      key: 'actions',
                      label: t({ id: 'common.actions', message: 'Actions' }),
                      slots: [
                          (item) =>
                              // A cut long text cannot be edited here.
                              isListedWhole(field, item.value) ? (
                                  <RowActionButton
                                      icon="edit"
                                      label={t({
                                          id: 'field.value.edit',
                                          message: 'Edit value',
                                      })}
                                      onClick={() => {
                                          setEdited(item);
                                      }}
                                  />
                              ) : null,
                          (item) => (
                              <RowActionButton
                                  icon="delete"
                                  label={t({
                                      id: 'field.value.delete',
                                      message: 'Delete value',
                                  })}
                                  onClick={() => {
                                      setDeleted([item]);
                                  }}
                              />
                          ),
                      ],
                  } as const satisfies TableColumn<MetadataFieldValue>,
              ]
            : []),
    ];

    return (
        <>
            <SelectionRow>
                {canChange && selecting ? (
                    <ValueSelectionBar
                        count={selectedValues.length}
                        onMerge={
                            hasNamedValues(field.type)
                                ? () => {
                                      setMerged(selectedValues);
                                  }
                                : undefined
                        }
                        onDelete={() => {
                            setDeleted(selectedValues);
                        }}
                        onClose={endSelecting}
                    />
                ) : null}
            </SelectionRow>
            <Table
                columns={columns}
                groups={[{ key: 'values', heading: null, items: values }]}
                itemKey={keyOf}
                selection={
                    canChange
                        ? {
                              mode: selectMode,
                              canSelect: () => true,
                          }
                        : undefined
                }
            />
            <EditValueDialog
                field={field}
                item={edited}
                onClose={() => {
                    setEdited(null);
                }}
            />
            <DeleteValuesDialog
                field={field}
                items={deleted}
                onClose={() => {
                    setDeleted(null);
                }}
                onDeleted={endSelecting}
            />
            <MergeValuesDialog
                field={field}
                items={merged}
                onClose={() => {
                    setMerged(null);
                }}
                onMerged={endSelecting}
            />
        </>
    );
}

function keyOf(item: MetadataFieldValue): string {
    return String(item.value);
}
