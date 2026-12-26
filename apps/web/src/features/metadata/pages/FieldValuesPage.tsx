import {
    canEditValues,
    canHaveAliases,
    type MetadataField,
    type MetadataFieldValue,
} from '@coorpus/rest-contract';
import { Trans, useLingui } from '@lingui/react/macro';
import { useQuery } from '@tanstack/react-query';
import { useParams } from '@tanstack/react-router';
import { type ReactElement, useState } from 'react';

import {
    PageHeader,
    PageHeaderSpacer,
    PageTitle,
} from '../../../layout/PageHeader';
import { Button } from '../../../ui/Button';
import { Table, type TableColumn } from '../../../ui/Table';
import { sessionStore } from '../../auth/session.store';
import { EbookCount } from '../../ebook/components/EbookCount';
import { BackToFields } from '../components/BackToFields';
import { EditValueDialog } from '../components/EditValueDialog';
import { FieldActions } from '../components/FieldActions';
import { formatListedValue, isCountedIn } from '../field-values';
import { listMetadataFieldValues } from '../metadata.api';
import { useMetadataFields } from '../metadata.queries';
import styles from './FieldPages.module.css';

/**
 * One field: what can be done to it, and its distinct values with how many
 * e-books hold each, and their aliases where the field has such.
 */
export function FieldValuesPage(): ReactElement {
    const { fieldKey: key } = useParams({ from: '/app/fields/$fieldKey' });
    const fields = useMetadataFields();
    const { t } = useLingui();
    const [actionError, setActionError] = useState<string | null>(null);
    const field = fields.data?.find((candidate) => candidate.key === key);

    const { data, error, isPending } = useQuery({
        queryKey: ['metadata-fields', key, 'values'],
        queryFn: () =>
            sessionStore.authorizedRequest((accessToken) =>
                listMetadataFieldValues(key, accessToken),
            ),
    });

    return (
        <>
            <PageHeader>
                <BackToFields />
                <PageTitle>
                    {field?.name ?? t({ id: 'common.field', message: 'Field' })}
                </PageTitle>
                <PageHeaderSpacer />
                {field === undefined ? null : (
                    <FieldActions
                        // Another field's page starts with no dialog open.
                        key={field.key}
                        field={field}
                        onError={setActionError}
                    />
                )}
            </PageHeader>
            <main className={styles.content}>
                {isPending ? (
                    <p className={styles.notice}>
                        <Trans id="common.loading">Loading…</Trans>
                    </p>
                ) : null}
                {error === null ? null : (
                    <p role="alert" className={styles.error}>
                        {error.message}
                    </p>
                )}
                {actionError === null ? null : (
                    <p role="alert" className={styles.error}>
                        {actionError}
                    </p>
                )}
                {data === undefined || field === undefined ? null : (
                    <>
                        {data.items.length === 0 ? (
                            <p className={styles.notice}>
                                <Trans id="field.values.empty">
                                    No book has a value in this field.
                                </Trans>
                            </p>
                        ) : (
                            <FieldValueTable
                                field={field}
                                values={data.items}
                            />
                        )}
                    </>
                )}
            </main>
        </>
    );
}

interface FieldValueTableProps {
    readonly field: MetadataField;
    readonly values: readonly MetadataFieldValue[];
}

function FieldValueTable({
    field,
    values,
}: FieldValueTableProps): ReactElement {
    const { t } = useLingui();
    /** The value being edited. */
    const [edited, setEdited] = useState<MetadataFieldValue | null>(null);
    const hasEditableValues = canEditValues(field.type);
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
        ...(hasEditableValues && field.state === 'active'
            ? [
                  {
                      kind: 'actions',
                      key: 'actions',
                      label: t({ id: 'common.actions', message: 'Actions' }),
                      slots: [
                          (item) => (
                              <Button
                                  variant="ghost"
                                  size="small"
                                  iconOnly
                                  leadingIcon="edit"
                                  aria-label={t({
                                      id: 'field.value.edit',
                                      message: 'Edit value',
                                  })}
                                  title={t({
                                      id: 'field.value.edit',
                                      message: 'Edit value',
                                  })}
                                  onClick={() => {
                                      setEdited(item);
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
            <Table
                columns={columns}
                groups={[{ key: 'values', heading: null, items: values }]}
                itemKey={(item) => String(item.value)}
            />
            <EditValueDialog
                field={field}
                item={edited}
                onClose={() => {
                    setEdited(null);
                }}
            />
        </>
    );
}
