import { canChangeValues, type MetadataFieldKey } from '@coorpus/rest-contract';
import { Trans, useLingui } from '@lingui/react/macro';
import { useQuery } from '@tanstack/react-query';
import { useParams } from '@tanstack/react-router';
import { type ReactElement, useState } from 'react';

import {
    PageHeader,
    PageHeaderSpacer,
    PageTitle,
} from '../../../layout/PageHeader';
import { useSelectMode } from '../../../lib/use-select-mode';
import { sessionStore } from '../../auth/session.store';
import { BackToFields } from '../components/BackToFields';
import { FieldActions } from '../components/FieldActions';
import { FieldValueTable } from '../components/FieldValueTable';
import { SelectButton } from '../components/SelectButton';
import { listMetadataFieldValues } from '../metadata.api';
import { useMetadataFields } from '../metadata.queries';
import styles from './FieldPages.module.css';

export function FieldValuesPage(): ReactElement {
    const { fieldKey } = useParams({ from: '/app/fields/$fieldKey' });

    // Another field's page starts with no dialog open and nothing selected.
    return <FieldValues key={fieldKey} fieldKey={fieldKey} />;
}

/**
 * One field: what can be done to it, and its distinct values with how many
 * e-books hold each, and their aliases where the field has such.
 */
function FieldValues({
    fieldKey: key,
}: {
    readonly fieldKey: MetadataFieldKey;
}): ReactElement {
    const fields = useMetadataFields();
    const { t } = useLingui();
    const selectMode = useSelectMode();
    const [actionError, setActionError] = useState<string | null>(null);
    const field = fields.data?.find((candidate) => candidate.key === key);

    const { data, error, isPending } = useQuery({
        queryKey: ['metadata-fields', key, 'values'],
        queryFn: () =>
            sessionStore.authorizedRequest((accessToken) =>
                listMetadataFieldValues(key, accessToken),
            ),
    });
    const canSelect =
        field?.state === 'active' &&
        canChangeValues(key) &&
        data !== undefined &&
        data.items.length > 0;

    return (
        <>
            <PageHeader>
                <BackToFields />
                <PageTitle>
                    {field?.name ?? t({ id: 'common.field', message: 'Field' })}
                </PageTitle>
                <PageHeaderSpacer />
                {canSelect ? <SelectButton selectMode={selectMode} /> : null}
                {field === undefined ? null : (
                    <FieldActions field={field} onError={setActionError} />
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
                                selectMode={selectMode}
                            />
                        )}
                    </>
                )}
            </main>
        </>
    );
}
