import type {
    MetadataField,
    OrganizationFieldKey,
} from '@coorpus/rest-contract';
import { Trans, useLingui } from '@lingui/react/macro';
import { useQueryClient } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { type ReactElement, type ReactNode, useState } from 'react';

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
import linkStyles from '../../../ui/TextLink.module.css';
import { sessionStore } from '../../auth/session.store';
import {
    useCategories,
    useStatuses,
} from '../../organization/organization.queries';
import { CreateFieldDialog } from '../components/CreateFieldDialog';
import { DeleteFieldDialog } from '../components/DeleteFieldDialog';
import { EditFieldDialog } from '../components/EditFieldDialog';
import { FieldEbooksDialog } from '../components/FieldEbooksDialog';
import { organizationFieldName } from '../field-names';
import { fieldTypeName } from '../field-values';
import type { ListedField } from '../listed-field';
import { deleteMetadataField } from '../metadata.api';
import {
    METADATA_FIELDS_QUERY_KEY,
    useMetadataFields,
} from '../metadata.queries';
import styles from './FieldPages.module.css';

/** Where the values of an organization field are managed. */
const ORGANIZATION_FIELD_PAGES = {
    category: '/categories',
    status: '/statuses',
} as const satisfies Readonly<Record<OrganizationFieldKey, string>>;

/** A category or a status, as far as counting its e-books goes. */
interface CountedValue {
    readonly ebookCount: number;
}

/** An e-book has at most one category and one status, so the counts add up. */
function totalEbookCount(values: readonly CountedValue[]): number {
    return values.reduce((total, value) => total + value.ebookCount, 0);
}

/**
 * Every field, default and custom, with how many e-books have a value in it:
 * the global fields first, then the local ones. With no local fields the table
 * is not divided. Category and status are listed after the default fields. A
 * field's name opens its values, or the category's or status's own page; its
 * count opens the list of those e-books. Custom fields are managed here.
 * Editing and hiding a field that is not custom are drawn, but inert for now.
 */
export function FieldListPage(): ReactElement {
    const queryClient = useQueryClient();
    const { t } = useLingui();
    const metadataFields = useMetadataFields();
    const categories = useCategories();
    const statuses = useStatuses();
    const [creating, setCreating] = useState(false);
    const [reviewing, setReviewing] = useState<ListedField | null>(null);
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

    const error = metadataFields.error ?? categories.error ?? statuses.error;
    const isPending =
        metadataFields.isPending || categories.isPending || statuses.isPending;
    const isLoaded =
        metadataFields.data !== undefined &&
        categories.data !== undefined &&
        statuses.data !== undefined;

    const fields = metadataFields.data ?? [];
    const defaultFields = fields.filter((field) => !field.isCustom);
    const customFields = fields.filter((field) => field.isCustom);
    const localFields = customFields.filter((field) => !field.isGlobal);
    const hasLocalFields = localFields.length > 0;

    const metadataRow = (field: MetadataField): ReactElement => (
        <FieldRow
            key={field.key}
            field={field}
            name={<MetadataFieldName field={field} />}
            onReview={setReviewing}
        >
            {field.isCustom ? (
                <CustomFieldActions
                    field={field}
                    onEdit={setEditing}
                    onDelete={setDeleting}
                />
            ) : (
                <InertFieldActions field={field} />
            )}
        </FieldRow>
    );

    const organizationRow = (
        key: OrganizationFieldKey,
        values: readonly CountedValue[],
    ): ReactElement => {
        const field: ListedField = {
            key,
            name: organizationFieldName(key),
            type: 'select',
            ebookCount: totalEbookCount(values),
        };

        return (
            <FieldRow
                key={key}
                field={field}
                name={
                    <Link
                        to={ORGANIZATION_FIELD_PAGES[key]}
                        className={styles.link}
                    >
                        {field.name}
                    </Link>
                }
                onReview={setReviewing}
            >
                <InertFieldActions field={field} />
            </FieldRow>
        );
    };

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
                        <ul className={styles.list}>
                            {defaultFields.map(metadataRow)}
                            {organizationRow('category', categories.data)}
                            {organizationRow('status', statuses.data.items)}
                            {customFields
                                .filter((field) => field.isGlobal)
                                .map(metadataRow)}
                        </ul>
                        {hasLocalFields ? (
                            <>
                                <h2 className={styles.groupHeading}>
                                    <Trans id="fields.local">
                                        Only where filled in
                                    </Trans>
                                </h2>
                                <ul className={styles.list}>
                                    {localFields.map(metadataRow)}
                                </ul>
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
    readonly field: ListedField;
    /** The field's name as shown: a link where there is a page to open. */
    readonly name: ReactNode;
    readonly onReview: (field: ListedField) => void;
    /** The two buttons at the end of the row. */
    readonly children: ReactNode;
}

function FieldRow({
    field,
    name,
    onReview,
    children,
}: FieldRowProps): ReactElement {
    const { t } = useLingui();
    const showEbooksLabel = t({
        id: 'fields.showEbooksNamed',
        message: `Show books with ${field.name}`,
    });

    return (
        <li className={styles.fieldRow}>
            <span className={styles.name}>{name}</span>
            <span className={styles.muted}>{fieldTypeName(field.type)}</span>
            <span className={styles.number}>
                <button
                    type="button"
                    className={linkStyles.link}
                    aria-label={`${String(field.ebookCount)}, ${showEbooksLabel}`}
                    title={t({
                        id: 'fields.showEbooks',
                        message: 'Show books',
                    })}
                    onClick={() => {
                        onReview(field);
                    }}
                >
                    {field.ebookCount}
                </button>
            </span>
            <span className={styles.actions}>{children}</span>
        </li>
    );
}

/** Long text has no distinct values to browse, so its name is no link. */
function MetadataFieldName({
    field,
}: {
    readonly field: MetadataField;
}): ReactElement {
    if (field.type === 'longText') {
        return <>{field.name}</>;
    }

    return (
        <Link
            to="/fields/$fieldKey"
            params={{ fieldKey: field.key }}
            className={styles.link}
        >
            {field.name}
        </Link>
    );
}

interface CustomFieldActionsProps {
    readonly field: MetadataField;
    readonly onEdit: (field: MetadataField) => void;
    readonly onDelete: (field: MetadataField) => void;
}

function CustomFieldActions({
    field,
    onEdit,
    onDelete,
}: CustomFieldActionsProps): ReactElement {
    const { t } = useLingui();

    return (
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
                title={t({ id: 'common.edit', message: 'Edit' })}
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
                title={t({ id: 'common.delete', message: 'Delete' })}
                onClick={() => {
                    onDelete(field);
                }}
            />
        </>
    );
}

/** Editing and hiding a field that is not custom: not available yet. */
function InertFieldActions({
    field,
}: {
    readonly field: ListedField;
}): ReactElement {
    const { t } = useLingui();

    return (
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
    );
}
