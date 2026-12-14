import type { Ebook, OrganizationFieldKey } from '@coorpus/rest-contract';
import { useQueryClient } from '@tanstack/react-query';
import { type ReactElement, useId, useState } from 'react';

import { toFormError } from '../../../lib/forms';
import fieldStyles from '../../../ui/Field.module.css';
import { sessionStore } from '../../auth/session.store';
import { OrganizationSelect } from '../../organization/components/OrganizationSelect';
import { invalidateOrganization } from '../../organization/organization.queries';
import {
    type OrganizationField,
    useOrganizationFields,
} from '../../organization/organization-fields';
import { updateEbook } from '../ebook.api';
import { ebookBySlugQueryKey } from '../ebook.queries';
import styles from './EbookDetails.module.css';

interface EbookOrganizationSelectsProps {
    readonly ebook: Ebook;
    readonly className?: string | undefined;
}

/** Category and status as the e-book is read: a choice saves at once. */
export function EbookOrganizationSelects({
    ebook,
    className,
}: EbookOrganizationSelectsProps): ReactElement {
    const queryClient = useQueryClient();
    const fields = useOrganizationFields();
    const [error, setError] = useState<string | null>(null);

    const change = async (
        key: OrganizationFieldKey,
        id: string | null,
    ): Promise<void> => {
        setError(null);

        try {
            const updated = await sessionStore.authorizedRequest(
                (accessToken) =>
                    updateEbook(
                        ebook.id,
                        key === 'category'
                            ? { categoryId: id }
                            : { statusId: id },
                        accessToken,
                    ),
            );

            queryClient.setQueryData(
                ebookBySlugQueryKey(updated.slug),
                updated,
            );
            await invalidateOrganization(queryClient);
        } catch (caught: unknown) {
            setError(toFormError(caught).message);
        }
    };

    return (
        <>
            <div className={className}>
                {fields.map((field) => (
                    <OrganizationChoice
                        key={field.key}
                        field={field}
                        value={organizationValue(ebook, field.key)}
                        onChange={(id) => {
                            void change(field.key, id);
                        }}
                    />
                ))}
            </div>
            {error === null ? null : (
                <p role="alert" className={styles.error}>
                    {error}
                </p>
            )}
        </>
    );
}

interface OrganizationChoiceProps {
    readonly field: OrganizationField;
    readonly value: string | null;
    readonly onChange: (id: string | null) => void;
}

function OrganizationChoice({
    field,
    value,
    onChange,
}: OrganizationChoiceProps): ReactElement {
    const id = useId();

    return (
        <div className={fieldStyles.field}>
            <label className={fieldStyles.label} htmlFor={id}>
                {field.name}
            </label>
            <OrganizationSelect
                id={id}
                field={field}
                value={value ?? ''}
                onChange={(event) => {
                    onChange(
                        event.target.value === '' ? null : event.target.value,
                    );
                }}
            />
        </div>
    );
}

/** The e-book's value of an organization field; null when it has none. */
function organizationValue(
    ebook: Ebook,
    key: OrganizationFieldKey,
): string | null {
    return key === 'category' ? ebook.categoryId : ebook.statusId;
}
