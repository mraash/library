import { NO_STATUS_LABEL, type Status } from '@coorpus/rest-contract';
import { Trans, useLingui } from '@lingui/react/macro';
import { useQueryClient } from '@tanstack/react-query';
import { type ReactElement, useId, useState } from 'react';

import {
    HeaderIconButton,
    PageHeader,
    PageHeaderSpacer,
    PageTitle,
} from '../../../layout/PageHeader';
import { classNames } from '../../../lib/class-names';
import { toFormError } from '../../../lib/forms';
import { Button } from '../../../ui/Button';
import { Field } from '../../../ui/Field';
import responsiveStyles from '../../../ui/Responsive.module.css';
import { Select } from '../../../ui/Select';
import { sessionStore } from '../../auth/session.store';
import { EbookCount } from '../../ebook/components/EbookCount';
import { BackToFields } from '../../metadata/components/BackToFields';
import { ConfirmDeleteDialog } from '../components/ConfirmDeleteDialog';
import { OrganizationFieldActions } from '../components/OrganizationFieldActions';
import {
    StatusDialog,
    type StatusDialogTarget,
} from '../components/StatusDialog';
import { deleteStatus, setDefaultStatus } from '../organization.api';
import { STATUSES_QUERY_KEY, useStatuses } from '../organization.queries';
import styles from './OrganizationPages.module.css';

/**
 * The status values with how many e-books have each and, below them, which
 * one a new e-book gets. No status ("-") is always there and cannot be
 * changed; a status still in use cannot be deleted.
 */
export function StatusesPage(): ReactElement {
    const queryClient = useQueryClient();
    const defaultSelectId = useId();
    const { t } = useLingui();
    const { data, error, isPending } = useStatuses();
    const [dialog, setDialog] = useState<StatusDialogTarget | null>(null);
    const [deleting, setDeleting] = useState<Status | null>(null);
    const [actionError, setActionError] = useState<string | null>(null);

    const run = async (
        action: (accessToken: string) => Promise<unknown>,
    ): Promise<void> => {
        setActionError(null);

        try {
            await sessionStore.authorizedRequest(action);
            await queryClient.invalidateQueries({
                queryKey: STATUSES_QUERY_KEY,
            });
        } catch (caught: unknown) {
            setActionError(toFormError(caught).message);
        }
    };

    const chooseDefault = (statusId: string | null): void => {
        void run((accessToken) => setDefaultStatus({ statusId }, accessToken));
    };

    const add = (): void => {
        setDialog({ kind: 'create' });
    };

    return (
        <>
            <PageHeader>
                <BackToFields />
                <PageTitle>
                    <Trans id="field.status">Status</Trans>
                </PageTitle>
                <PageHeaderSpacer />
                <OrganizationFieldActions />
                <span className={responsiveStyles.desktopOnly}>
                    <Button leadingIcon="add" onClick={add}>
                        <Trans id="statuses.add">Add status</Trans>
                    </Button>
                </span>
                <span className={responsiveStyles.mobileOnly}>
                    <HeaderIconButton
                        icon="add"
                        label={t({ id: 'statuses.add', message: 'Add status' })}
                        variant="primary"
                        onClick={add}
                    />
                </span>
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
                {data === undefined ? null : (
                    <>
                        <div>
                            <div className={styles.statusRow}>
                                <span className={styles.heading}>
                                    <Trans id="common.value">Value</Trans>
                                </span>
                                <span
                                    className={classNames(
                                        styles.heading,
                                        styles.number,
                                    )}
                                >
                                    <Trans id="common.ebooks">Books</Trans>
                                </span>
                                <span />
                            </div>
                            <ul className={styles.list}>
                                <li className={styles.statusRow}>
                                    <span
                                        className={classNames(
                                            styles.name,
                                            styles.muted,
                                        )}
                                    >
                                        {NO_STATUS_LABEL}
                                    </span>
                                    <span className={styles.number}>
                                        <EbookCount
                                            count={data.noStatusEbookCount}
                                            name={NO_STATUS_LABEL}
                                            condition={{
                                                field: 'status',
                                                operator: 'isEmpty',
                                            }}
                                        />
                                    </span>
                                    <span />
                                </li>
                                {data.items.map((status) => (
                                    <li
                                        key={status.id}
                                        className={styles.statusRow}
                                    >
                                        <span className={styles.name}>
                                            {status.name}
                                        </span>
                                        <span className={styles.number}>
                                            <EbookCount
                                                count={status.ebookCount}
                                                name={status.name}
                                                condition={{
                                                    field: 'status',
                                                    operator: 'is',
                                                    value: status.id,
                                                }}
                                            />
                                        </span>
                                        <span className={styles.actions}>
                                            <Button
                                                variant="ghost"
                                                size="small"
                                                iconOnly
                                                leadingIcon="edit"
                                                aria-label={t({
                                                    id: 'common.editNamed',
                                                    message: `Edit ${status.name}`,
                                                })}
                                                title={t({
                                                    id: 'common.edit',
                                                    message: 'Edit',
                                                })}
                                                onClick={() => {
                                                    setDialog({
                                                        kind: 'edit',
                                                        status,
                                                    });
                                                }}
                                            />
                                            <Button
                                                variant="ghost"
                                                size="small"
                                                iconOnly
                                                leadingIcon="delete"
                                                aria-label={t({
                                                    id: 'common.deleteNamed',
                                                    message: `Delete ${status.name}`,
                                                })}
                                                title={
                                                    status.ebookCount > 0
                                                        ? t({
                                                              id: 'statuses.inUse',
                                                              message: 'In use',
                                                          })
                                                        : t({
                                                              id: 'common.delete',
                                                              message: 'Delete',
                                                          })
                                                }
                                                disabled={status.ebookCount > 0}
                                                onClick={() => {
                                                    setDeleting(status);
                                                }}
                                            />
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        </div>
                        <div className={styles.defaultStatus}>
                            <Field
                                id={defaultSelectId}
                                label={t({
                                    id: 'statuses.default',
                                    message: 'Default status',
                                })}
                            >
                                <Select
                                    id={defaultSelectId}
                                    value={data.defaultStatusId ?? ''}
                                    options={[
                                        { value: '', label: NO_STATUS_LABEL },
                                        ...data.items.map((status) => ({
                                            value: status.id,
                                            label: status.name,
                                        })),
                                    ]}
                                    onChange={(statusId) => {
                                        chooseDefault(
                                            statusId === '' ? null : statusId,
                                        );
                                    }}
                                />
                            </Field>
                        </div>
                    </>
                )}
            </main>
            <StatusDialog
                target={dialog}
                onClose={() => {
                    setDialog(null);
                }}
            />
            <ConfirmDeleteDialog
                name={deleting?.name ?? null}
                onClose={() => {
                    setDeleting(null);
                }}
                onConfirm={() => {
                    if (deleting !== null) {
                        const { id } = deleting;

                        void run((accessToken) =>
                            deleteStatus(id, accessToken),
                        );
                    }
                }}
            />
        </>
    );
}
