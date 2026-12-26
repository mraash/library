import type { MetadataField, MetadataFieldValue } from '@coorpus/rest-contract';
import { Trans, useLingui } from '@lingui/react/macro';
import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from '@tanstack/react-router';
import type { ReactElement } from 'react';

import { PageHeader, PageTitle } from '../../../layout/PageHeader';
import { useBackLinkClick } from '../../../lib/use-history-back';
import { ButtonContent } from '../../../ui/Button';
import { buttonClassName } from '../../../ui/button-look';
import { Table, type TableColumn } from '../../../ui/Table';
import { sessionStore } from '../../auth/session.store';
import { EbookCount } from '../../ebook/components/EbookCount';
import { formatFieldValue, hasFieldValue } from '../field-values';
import { listMetadataFieldValues } from '../metadata.api';
import { useMetadataFields } from '../metadata.queries';
import styles from './FieldPages.module.css';

/** The distinct values of one field and how many e-books hold each. */
export function FieldValuesPage(): ReactElement {
    const { fieldKey: key } = useParams({ from: '/app/fields/$fieldKey' });
    const fields = useMetadataFields();
    const { t } = useLingui();
    const backLinkClick = useBackLinkClick();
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
    const columns: readonly TableColumn<MetadataFieldValue>[] = [
        {
            kind: 'content',
            key: 'value',
            heading: <Trans id="common.value">Value</Trans>,
            fill: true,
            tone: 'strong',
            cell: (item) => formatFieldValue(field, item.value),
        },
        {
            kind: 'content',
            key: 'ebooks',
            heading: <Trans id="common.ebooks">Books</Trans>,
            numeric: true,
            cell: (item) => (
                <EbookCount
                    count={item.ebookCount}
                    name={formatFieldValue(field, item.value)}
                    condition={{
                        field: field.key,
                        operator: field.type === 'list' ? 'contains' : 'is',
                        value: item.value,
                    }}
                    isCounted={(ebook) =>
                        hasFieldValue(ebook, field.key, item.value)
                    }
                />
            ),
        },
    ];

    return (
        <Table
            columns={columns}
            groups={[{ key: 'values', heading: null, items: values }]}
            itemKey={(item) => String(item.value)}
        />
    );
}
