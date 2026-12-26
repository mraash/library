import type {
    MetadataField,
    OrganizationFieldKey,
} from '@coorpus/rest-contract';
import { Trans, useLingui } from '@lingui/react/macro';
import { useQueryClient } from '@tanstack/react-query';
import { type ReactElement, useState } from 'react';

import {
    HeaderIconButton,
    PageHeader,
    PageHeaderSpacer,
    PageTitle,
} from '../../../layout/PageHeader';
import { toFormError } from '../../../lib/forms';
import { Button } from '../../../ui/Button';
import responsiveStyles from '../../../ui/Responsive.module.css';
import { sessionStore } from '../../auth/session.store';
import {
    useCategories,
    useStatuses,
} from '../../organization/organization.queries';
import { CreateFieldDialog } from '../components/CreateFieldDialog';
import { DeleteFieldDialog } from '../components/DeleteFieldDialog';
import { EditFieldDialog } from '../components/EditFieldDialog';
import { FieldTable } from '../components/FieldTable';
import { organizationFieldName } from '../field-names';
import type { ListedOrganizationField } from '../listed-field';
import { deleteMetadataField } from '../metadata.api';
import {
    METADATA_FIELDS_QUERY_KEY,
    PINNED_FIELDS_QUERY_KEY,
    useMetadataFields,
} from '../metadata.queries';
import styles from './FieldPages.module.css';

/** A category or a status, as far as counting its e-books goes. */
interface CountedValue {
    readonly ebookCount: number;
}

/** An e-book has at most one category and one status, so the counts add up. */
function organizationField(
    key: OrganizationFieldKey,
    values: readonly CountedValue[],
): ListedOrganizationField {
    return {
        key,
        name: organizationFieldName(key),
        type: 'select',
        ebookCount: values.reduce(
            (total, value) => total + value.ebookCount,
            0,
        ),
        isCustom: false,
    };
}

/**
 * Every field, default and custom, with the category and status after the
 * default ones. Custom fields are managed here, and default ones made global
 * or local; hiding a field, and editing the category and status, are drawn,
 * but inert for now.
 */
export function FieldListPage(): ReactElement {
    const queryClient = useQueryClient();
    const { t } = useLingui();
    const metadataFields = useMetadataFields();
    const categories = useCategories();
    const statuses = useStatuses();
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
                queryClient.invalidateQueries({
                    queryKey: PINNED_FIELDS_QUERY_KEY,
                }),
                queryClient.invalidateQueries({ queryKey: ['ebooks'] }),
            ]);
        } catch (caught: unknown) {
            setActionError(toFormError(caught).message);
        }
    };

    const error = metadataFields.error ?? categories.error ?? statuses.error;
    const isPending =
        metadataFields.isPending || categories.isPending || statuses.isPending;
    const isLoaded =
        metadataFields.data !== undefined &&
        categories.data !== undefined &&
        statuses.data !== undefined;

    const fields = metadataFields.data ?? [];
    const globalFields = fields.filter((field) => field.isGlobal);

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
                {!isLoaded ? null : (
                    <FieldTable
                        globalFields={[
                            ...globalFields.filter((field) => !field.isCustom),
                            organizationField('category', categories.data),
                            organizationField('status', statuses.data.items),
                            ...globalFields.filter((field) => field.isCustom),
                        ]}
                        localFields={fields.filter((field) => !field.isGlobal)}
                        onEdit={setEditing}
                        onDelete={setDeleting}
                    />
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
