import {
    isOrganizationFieldKey,
    type MetadataField,
    type OrganizationFieldKey,
} from '@coorpus/rest-contract';
import { Trans, useLingui } from '@lingui/react/macro';
import { Link } from '@tanstack/react-router';
import type { ReactElement } from 'react';

import { Button } from '../../../ui/Button';
import { UNAVAILABLE_TITLE } from '../../../ui/button-look';
import { Table, type TableColumn, type TableGroup } from '../../../ui/Table';
import { EbookCount } from '../../ebook/components/EbookCount';
import { fieldTypeName } from '../field-values';
import type { ListedField } from '../listed-field';
import styles from './FieldTable.module.css';

/** Where the values of an organization field are managed. */
const ORGANIZATION_FIELD_PAGES = {
    category: '/categories',
    status: '/statuses',
} as const satisfies Readonly<Record<OrganizationFieldKey, string>>;

interface FieldTableProps {
    readonly globalFields: readonly ListedField[];
    readonly localFields: readonly ListedField[];
    readonly onEdit: (field: MetadataField) => void;
    readonly onDelete: (field: MetadataField) => void;
}

/**
 * The fields with how many e-books have a value in each: the global ones
 * first, then the local ones. With no local fields the table is not divided.
 */
export function FieldTable({
    globalFields,
    localFields,
    onEdit,
    onDelete,
}: FieldTableProps): ReactElement {
    const { t } = useLingui();
    const hasLocalFields = localFields.length > 0;

    const columns: readonly TableColumn<ListedField>[] = [
        {
            kind: 'content',
            key: 'name',
            heading: <Trans id="common.name">Name</Trans>,
            fill: true,
            tone: 'strong',
            cell: (field) => <FieldName field={field} />,
        },
        {
            kind: 'content',
            key: 'type',
            heading: <Trans id="common.type">Type</Trans>,
            tone: 'muted',
            wideOnly: true,
            cell: (field) => fieldTypeName(field.type),
        },
        {
            kind: 'content',
            key: 'ebooks',
            heading: <Trans id="common.ebooks">Books</Trans>,
            numeric: true,
            cell: (field) => (
                <EbookCount
                    count={field.ebookCount}
                    name={field.name}
                    condition={{ field: field.key, operator: 'isNotEmpty' }}
                />
            ),
        },
        {
            kind: 'actions',
            key: 'actions',
            label: t({ id: 'common.actions', message: 'Actions' }),
            slots: [
                (field) => <EditButton field={field} onEdit={onEdit} />,
                (field) =>
                    field.isCustom ? (
                        <DeleteButton field={field} onDelete={onDelete} />
                    ) : (
                        <HideButton field={field} />
                    ),
            ],
        },
    ];

    const globalGroup: TableGroup<ListedField> = {
        key: 'global',
        heading: hasLocalFields ? (
            <Trans id="fields.global">In all books</Trans>
        ) : null,
        items: globalFields,
    };

    const localGroup: TableGroup<ListedField> = {
        key: 'local',
        heading: <Trans id="fields.local">Only where filled in</Trans>,
        items: localFields,
    };

    return (
        <Table
            columns={columns}
            groups={hasLocalFields ? [globalGroup, localGroup] : [globalGroup]}
            itemKey={(field) => field.key}
        />
    );
}

interface FieldProps {
    readonly field: ListedField;
}

/**
 * Opens the field's values, or the category's or status's own page. Long text
 * has no distinct values to browse, so its name is no link.
 */
function FieldName({ field }: FieldProps): ReactElement {
    if (isOrganizationFieldKey(field.key)) {
        return (
            <Link
                to={ORGANIZATION_FIELD_PAGES[field.key]}
                className={styles.link}
            >
                {field.name}
            </Link>
        );
    }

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

interface EditButtonProps extends FieldProps {
    readonly onEdit: (field: MetadataField) => void;
}

/** Only a custom field can be edited for now. */
function EditButton({ field, onEdit }: EditButtonProps): ReactElement {
    const { t } = useLingui();

    return (
        <Button
            variant="ghost"
            size="small"
            iconOnly
            leadingIcon="edit"
            aria-label={t({
                id: 'common.editNamed',
                message: `Edit ${field.name}`,
            })}
            title={
                field.isCustom
                    ? t({ id: 'common.edit', message: 'Edit' })
                    : t(UNAVAILABLE_TITLE)
            }
            disabled={!field.isCustom}
            onClick={() => {
                if (field.isCustom) {
                    onEdit(field);
                }
            }}
        />
    );
}

interface DeleteButtonProps {
    readonly field: MetadataField;
    readonly onDelete: (field: MetadataField) => void;
}

function DeleteButton({ field, onDelete }: DeleteButtonProps): ReactElement {
    const { t } = useLingui();

    return (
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
    );
}

/** Not available yet. */
function HideButton({ field }: FieldProps): ReactElement {
    const { t } = useLingui();

    return (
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
    );
}
