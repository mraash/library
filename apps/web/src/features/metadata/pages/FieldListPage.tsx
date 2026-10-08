import type { MetadataField } from '@coorpus/rest-contract';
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
import responsiveStyles from '../../../ui/Responsive.module.css';
import { sessionStore } from '../../auth/session.store';
import { CreateFieldDialog } from '../components/CreateFieldDialog';
import { DeleteFieldDialog } from '../components/DeleteFieldDialog';
import { EditFieldDialog } from '../components/EditFieldDialog';
import { FIELD_TYPE_NAMES } from '../field-values';
import { deleteMetadataField } from '../metadata.api';
import {
    METADATA_FIELDS_QUERY_KEY,
    useMetadataFields,
} from '../metadata.queries';
import styles from './FieldPages.module.css';

/**
 * Every metadata field, default and custom, with how many e-books have a
 * value in it. A field's name opens its values; custom fields are managed
 * here.
 */
export function FieldListPage(): ReactElement {
    const queryClient = useQueryClient();
    const { data, error, isPending } = useMetadataFields();
    const [creating, setCreating] = useState(false);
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

    return (
        <>
            <PageHeader withMenu>
                <PageTitle>Fields</PageTitle>
                <PageHeaderSpacer />
                <span className={responsiveStyles.desktopOnly}>
                    <Button
                        leadingIcon="add"
                        onClick={() => {
                            setCreating(true);
                        }}
                    >
                        Add field
                    </Button>
                </span>
                <span className={responsiveStyles.mobileOnly}>
                    <HeaderIconButton
                        icon="add"
                        label="Add field"
                        variant="primary"
                        onClick={() => {
                            setCreating(true);
                        }}
                    />
                </span>
            </PageHeader>
            <main className={styles.content}>
                {isPending ? <p className={styles.notice}>Loading…</p> : null}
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
                            <span className={styles.heading}>Name</span>
                            <span className={styles.heading}>Type</span>
                            <span
                                className={classNames(
                                    styles.heading,
                                    styles.number,
                                )}
                            >
                                E-books
                            </span>
                            <span />
                        </div>
                        <ul className={styles.list}>
                            {data.map((field) => (
                                <li key={field.key} className={styles.fieldRow}>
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
                                        {field.isCustom ? null : (
                                            <span className={styles.badge}>
                                                Default
                                            </span>
                                        )}
                                    </span>
                                    <span className={styles.muted}>
                                        {FIELD_TYPE_NAMES[field.type]}
                                    </span>
                                    <span
                                        className={classNames(
                                            styles.muted,
                                            styles.number,
                                        )}
                                    >
                                        {field.ebookCount}
                                    </span>
                                    <span className={styles.actions}>
                                        {field.isCustom ? (
                                            <>
                                                <Button
                                                    variant="ghost"
                                                    size="small"
                                                    iconOnly
                                                    leadingIcon="edit"
                                                    aria-label={`Edit ${field.name}`}
                                                    title="Edit"
                                                    onClick={() => {
                                                        setEditing(field);
                                                    }}
                                                />
                                                <Button
                                                    variant="ghost"
                                                    size="small"
                                                    iconOnly
                                                    leadingIcon="delete"
                                                    aria-label={`Delete ${field.name}`}
                                                    title="Delete"
                                                    onClick={() => {
                                                        setDeleting(field);
                                                    }}
                                                />
                                            </>
                                        ) : null}
                                    </span>
                                </li>
                            ))}
                        </ul>
                    </div>
                )}
            </main>
            <CreateFieldDialog open={creating} onOpenChange={setCreating} />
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
