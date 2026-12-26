import {
    canHaveAliases,
    type MetadataField,
    type MetadataFieldValue,
} from '@coorpus/rest-contract';
import { Trans, useLingui } from '@lingui/react/macro';
import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from '@tanstack/react-router';
import { type ReactElement, useState } from 'react';

import {
    PageHeader,
    PageHeaderSpacer,
    PageTitle,
} from '../../../layout/PageHeader';
import { useBackLinkClick } from '../../../lib/use-history-back';
import { Button, ButtonContent } from '../../../ui/Button';
import { buttonClassName } from '../../../ui/button-look';
import { Table, type TableColumn } from '../../../ui/Table';
import { sessionStore } from '../../auth/session.store';
import { EbookCount } from '../../ebook/components/EbookCount';
import { FieldActions } from '../components/FieldActions';
import { ValueAliasesDialog } from '../components/ValueAliasesDialog';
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
    const backLinkClick = useBackLinkClick();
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
                {/* Reached from the field list, so going back returns there. */}
                <Link
                    to="/fields"
                    replace
                    onClick={backLinkClick}
                    aria-label={t({
                        id: 'fields.back',
                        message: 'Back to fields',
                    })}
                    title={t({ id: 'fields.back', message: 'Back to fields' })}
                    className={buttonClassName({
                        variant: 'ghost',
                        iconOnly: true,
                        leadingIcon: 'arrow_back',
                    })}
                >
                    <ButtonContent leadingIcon="arrow_back" />
                </Link>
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
    /** The value whose aliases are being edited. */
    const [edited, setEdited] = useState<MetadataFieldValue | null>(null);
    const hasAliases = canHaveAliases(field.key, field.type);
    const columns: readonly TableColumn<MetadataFieldValue>[] = [
        {
            kind: 'content',
            key: 'value',
            heading: <Trans id="common.value">Value</Trans>,
            fill: true,
            tone: 'strong',
            cell: (item) => formatListedValue(field, item.value),
        },
        ...(hasAliases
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
        ...(hasAliases && field.state === 'active'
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
                                      id: 'field.aliases.edit',
                                      message: 'Edit aliases',
                                  })}
                                  title={t({
                                      id: 'field.aliases.edit',
                                      message: 'Edit aliases',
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
            <ValueAliasesDialog
                field={field}
                item={edited}
                onClose={() => {
                    setEdited(null);
                }}
            />
        </>
    );
}
