import type { MetadataField } from '@coorpus/rest-contract';
import { Trans, useLingui } from '@lingui/react/macro';
import { useQueryClient } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { type ReactElement, useState } from 'react';

import {
    HeaderIconButton,
    PageHeader,
    PageHeaderSpacer,
    PageTitle,
} from '../../../layout/PageHeader';
import { classNames } from '../../../lib/class-names';
import { toFormError } from '../../../lib/forms';
import { Button } from '../../../ui/Button';
import { UNAVAILABLE_TITLE } from '../../../ui/button-look';
import responsiveStyles from '../../../ui/Responsive.module.css';
import { sessionStore } from '../../auth/session.store';
import { CreateFieldDialog } from '../components/CreateFieldDialog';
import { DeleteFieldDialog } from '../components/DeleteFieldDialog';
import { EditFieldDialog } from '../components/EditFieldDialog';
import { FieldEbooksDialog } from '../components/FieldEbooksDialog';
import { fieldTypeName } from '../field-values';
import { deleteMetadataField } from '../metadata.api';
import {
    METADATA_FIELDS_QUERY_KEY,
    useMetadataFields,
} from '../metadata.queries';
import styles from './FieldPages.module.css';

/**
 * Every metadata field, default and custom, with how many e-books have a
 * value in it: the global fields first, then the local ones. With no local
 * fields the table is not divided. A field's name opens its values; custom
 * fields are managed here. Editing and hiding a default field are drawn, but
 * inert for now.
 */
export function FieldListPage(): ReactElement {
    const queryClient = useQueryClient();
    const { t } = useLingui();
    const { data, error, isPending } = useMetadataFields();
    const [creating, setCreating] = useState(false);
    const [reviewing, setReviewing] = useState<MetadataField | null>(null);
    const [editing, setEditing] = useState<MetadataField | null>(null);
    const [deleting, setDeleting] = useState<MetadataField | null>(null);
    const [actionError, setActionError] = useState<string | null>(null);

    const remove = async (field: MetadataField): Promise<void> => {
        setActionError(null);

        try {
            await sessionStore.authorizedRequest((accessToken) =>
                deleteMetadataField(field.key, accessToken),
            );
            await Promise.all([
                queryClient.invalidateQueries({
                    queryKey: METADATA_FIELDS_QUERY_KEY,
                }),
                queryClient.invalidateQueries({ queryKey: ['ebooks'] }),
            ]);
        } catch (caught: unknown) {
            setActionError(toFormError(caught).message);
        }
    };

    const hasLocalFields = (data ?? []).some((field) => !field.isGlobal);

    const rowsOf = (isGlobal: boolean): readonly ReactElement[] =>
        (data ?? [])
            .filter((field) => field.isGlobal === isGlobal)
            .map((field) => (
                <FieldRow
                    key={field.key}
                    field={field}
                    onReview={setReviewing}
                    onEdit={setEditing}
                    onDelete={setDeleting}
                />
            ));

    return (
        <>
            <PageHeader withMenu>
                <PageTitle>
                    <Trans id="nav.fields">Fields</Trans>
                </PageTitle>
                <PageHeaderSpacer />
                <span className={responsiveStyles.desktopOnly}>
                    <Button
                        leadingIcon="add"
                        onClick={() => {
                            setCreating(true);
                        }}
                    >
                        <Trans id="fields.add">Add field</Trans>
                    </Button>
                </span>
                <span className={responsiveStyles.mobileOnly}>
                    <HeaderIconButton
                        icon="add"
                        label={t({ id: 'fields.add', message: 'Add field' })}
                        variant="primary"
                        onClick={() => {
                            setCreating(true);
                        }}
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
                    <div>
                        <div className={styles.fieldRow}>
                            <span className={styles.heading}>
                                <Trans id="common.name">Name</Trans>
                            </span>
                            <span className={styles.heading}>
                                <Trans id="common.type">Type</Trans>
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
                        {hasLocalFields ? (
                            <h2 className={styles.groupHeading}>
                                <Trans id="fields.global">In all books</Trans>
                            </h2>
                        ) : null}
                        <ul className={styles.list}>{rowsOf(true)}</ul>
                        {hasLocalFields ? (
                            <>
                                <h2 className={styles.groupHeading}>
                                    <Trans id="fields.local">
                                        Only where filled in
                                    </Trans>
                                </h2>
                                <ul className={styles.list}>{rowsOf(false)}</ul>
                            </>
                        ) : null}
                    </div>
                )}
            </main>
            <CreateFieldDialog open={creating} onOpenChange={setCreating} />
            <FieldEbooksDialog
                field={reviewing}
                onClose={() => {
                    setReviewing(null);
                }}
            />
            <EditFieldDialog
                field={editing}
                onClose={() => {
                    setEditing(null);
                }}
            />
            <DeleteFieldDialog
                field={deleting}
                onClose={() => {
                    setDeleting(null);
                }}
                onConfirm={(field) => {
                    void remove(field);
                }}
            />
        </>
    );
}

interface FieldRowProps {
    readonly field: MetadataField;
    readonly onReview: (field: MetadataField) => void;
    readonly onEdit: (field: MetadataField) => void;
    readonly onDelete: (field: MetadataField) => void;
}

function FieldRow({
    field,
    onReview,
    onEdit,
    onDelete,
}: FieldRowProps): ReactElement {
    const { t } = useLingui();

    return (
        <li className={styles.fieldRow}>
            <span className={styles.name}>
                {field.type === 'longText' ? (
                    field.name
                ) : (
                    <Link
                        to="/fields/$fieldKey"
                        params={{ fieldKey: field.key }}
                        className={styles.link}
                    >
                        {field.name}
                    </Link>
                )}
            </span>
            <span className={styles.muted}>{fieldTypeName(field.type)}</span>
            <span className={classNames(styles.muted, styles.number)}>
                {field.ebookCount}
            </span>
            <span className={styles.actions}>
                <Button
                    variant="ghost"
                    size="small"
                    iconOnly
                    leadingIcon="library_books"
                    aria-label={t({
                        id: 'fields.showEbooksNamed',
                        message: `Show books with ${field.name}`,
                    })}
                    title={t({
                        id: 'fields.showEbooks',
                        message: 'Show books',
                    })}
                    onClick={() => {
                        onReview(field);
                    }}
                />
                {field.isCustom ? (
                    <>
                        <Button
                            variant="ghost"
                            size="small"
                            iconOnly
                            leadingIcon="edit"
                            aria-label={t({
                                id: 'common.editNamed',
                                message: `Edit ${field.name}`,
                            })}
                            title={t({
                                id: 'common.edit',
                                message: 'Edit',
                            })}
                            onClick={() => {
                                onEdit(field);
                            }}
                        />
                        <Button
                            variant="ghost"
                            size="small"
                            iconOnly
                            leadingIcon="delete"
                            aria-label={t({
                                id: 'common.deleteNamed',
                                message: `Delete ${field.name}`,
                            })}
                            title={t({
                                id: 'common.delete',
                                message: 'Delete',
                            })}
                            onClick={() => {
                                onDelete(field);
                            }}
                        />
                    </>
                ) : (
                    <>
                        <Button
                            variant="ghost"
                            size="small"
                            iconOnly
                            leadingIcon="edit"
                            aria-label={t({
                                id: 'common.editNamed',
                                message: `Edit ${field.name}`,
                            })}
                            title={t(UNAVAILABLE_TITLE)}
                            disabled
                        />
                        <Button
                            variant="ghost"
                            size="small"
                            iconOnly
                            leadingIcon="visibility_off"
                            aria-label={t({
                                id: 'fields.hideNamed',
                                message: `Hide ${field.name}`,
                            })}
                            title={t(UNAVAILABLE_TITLE)}
                            disabled
                        />
                    </>
                )}
            </span>
        </li>
    );
}
