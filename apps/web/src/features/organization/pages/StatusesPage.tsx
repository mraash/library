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
import choiceStyles from '../../../ui/Choice.module.css';
import responsiveStyles from '../../../ui/Responsive.module.css';
import { sessionStore } from '../../auth/session.store';
import { ConfirmDeleteDialog } from '../components/ConfirmDeleteDialog';
import {
    StatusDialog,
    type StatusDialogTarget,
} from '../components/StatusDialog';
import { deleteStatus, setDefaultStatus } from '../organization.api';
import { STATUSES_QUERY_KEY, useStatuses } from '../organization.queries';
import styles from './OrganizationPages.module.css';

/**
 * The status values, which one a new e-book gets, and how many e-books
 * have each. No status ("-") is always there and cannot be changed; a
 * status still in use cannot be deleted.
 */
export function StatusesPage(): ReactElement {
    const queryClient = useQueryClient();
    const radioName = useId();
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
            <PageHeader withMenu>
                <PageTitle>
                    <Trans>Status</Trans>
                </PageTitle>
                <PageHeaderSpacer />
                <span className={responsiveStyles.desktopOnly}>
                    <Button leadingIcon="add" onClick={add}>
                        <Trans>Add status</Trans>
                    </Button>
                </span>
                <span className={responsiveStyles.mobileOnly}>
                    <HeaderIconButton
                        icon="add"
                        label={t`Add status`}
                        variant="primary"
                        onClick={add}
                    />
                </span>
            </PageHeader>
            <main className={styles.content}>
                {isPending ? (
                    <p className={styles.notice}>
                        <Trans>Loading…</Trans>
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
                    <div role="radiogroup" aria-label={t`Default status`}>
                        <div className={styles.statusRow}>
                            <span
                                className={classNames(
                                    styles.heading,
                                    styles.center,
                                )}
                            >
                                <Trans>Default</Trans>
                            </span>
                            <span className={styles.heading}>
                                <Trans>Name</Trans>
                            </span>
                            <span
                                className={classNames(
                                    styles.heading,
                                    styles.number,
                                )}
                            >
                                <Trans>E-books</Trans>
                            </span>
                            <span />
                        </div>
                        <ul className={styles.list}>
                            <li className={styles.statusRow}>
                                <span className={styles.center}>
                                    <input
                                        type="radio"
                                        name={radioName}
                                        aria-label={t`New e-books get no status`}
                                        className={choiceStyles.radio}
                                        checked={data.defaultStatusId === null}
                                        onChange={() => {
                                            chooseDefault(null);
                                        }}
                                    />
                                </span>
                                <span
                                    className={classNames(
                                        styles.name,
                                        styles.muted,
                                    )}
                                >
                                    {NO_STATUS_LABEL}
                                </span>
                                <span />
                                <span />
                            </li>
                            {data.items.map((status) => (
                                <li
                                    key={status.id}
                                    className={styles.statusRow}
                                >
                                    <span className={styles.center}>
                                        <input
                                            type="radio"
                                            name={radioName}
                                            aria-label={t`New e-books get ${status.name}`}
                                            className={choiceStyles.radio}
                                            checked={
                                                data.defaultStatusId ===
                                                status.id
                                            }
                                            onChange={() => {
                                                chooseDefault(status.id);
                                            }}
                                        />
                                    </span>
                                    <span className={styles.name}>
                                        {status.name}
                                    </span>
                                    <span
                                        className={classNames(
                                            styles.muted,
                                            styles.number,
                                        )}
                                    >
                                        {status.ebookCount}
                                    </span>
                                    <span className={styles.actions}>
                                        <Button
                                            variant="ghost"
                                            size="small"
                                            iconOnly
                                            leadingIcon="edit"
                                            aria-label={t`Edit ${status.name}`}
                                            title={t`Edit`}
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
                                            aria-label={t`Delete ${status.name}`}
                                            title={
                                                status.ebookCount > 0
                                                    ? t`In use`
                                                    : t`Delete`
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
