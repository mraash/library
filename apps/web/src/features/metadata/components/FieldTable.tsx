import { Trans } from '@lingui/react/macro';
import type { ReactElement } from 'react';

import { Table, type TableColumn, type TableGroup } from '../../../ui/Table';
import { EbookCount } from '../../ebook/components/EbookCount';
import { fieldTypeName } from '../field-values';
import type { ListedField } from '../listed-field';
import { FieldLink } from './FieldLink';
import styles from './FieldTable.module.css';

interface FieldTableProps {
    readonly globalFields: readonly ListedField[];
    readonly localFields: readonly ListedField[];
    readonly disabledFields: readonly ListedField[];
    readonly blockedFields: readonly ListedField[];
}

/**
 * The fields with how many e-books have a value in each: the global ones
 * first, then the local, the disabled and the blocked ones. With global fields
 * only, the table is not divided.
 */
export function FieldTable({
    globalFields,
    localFields,
    disabledFields,
    blockedFields,
}: FieldTableProps): ReactElement {
    const columns: readonly TableColumn<ListedField>[] = [
        {
            kind: 'content',
            key: 'name',
            heading: <Trans id="common.name">Name</Trans>,
            fill: true,
            tone: 'strong',
            cell: (field) => (
                <FieldLink fieldKey={field.key} className={styles.link}>
                    {field.name}
                </FieldLink>
            ),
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
    ];

    const otherGroups = [
        {
            key: 'local',
            heading: <Trans id="fields.local">Only where filled in</Trans>,
            items: localFields,
        },
        {
            key: 'disabled',
            heading: <Trans id="fields.disabled">Disabled</Trans>,
            items: disabledFields,
        },
        {
            key: 'blocked',
            heading: <Trans id="fields.blocked">Blocked</Trans>,
            items: blockedFields,
        },
    ].filter((group) => group.items.length > 0);

    const globalGroup: TableGroup<ListedField> = {
        key: 'global',
        heading:
            otherGroups.length === 0 ? null : (
                <Trans id="fields.global">In all books</Trans>
            ),
        items: globalFields,
    };

    return (
        <Table
            columns={columns}
            groups={[globalGroup, ...otherGroups]}
            itemKey={(field) => field.key}
        />
    );
}
