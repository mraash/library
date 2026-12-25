import { NO_STATUS_LABEL } from '@coorpus/rest-contract';
import type { ReactElement } from 'react';

import { Select } from '../../../ui/Select';
import type { OrganizationField } from '../organization-fields';

/** What the empty option reads: no category, or the "-" status. */
const NO_CATEGORY_LABEL = '—';

interface OrganizationSelectProps {
    readonly id?: string | undefined;
    readonly field: OrganizationField;
    /** The id of the category or status; empty for none. */
    readonly value: string;
    readonly onChange: (value: string) => void;
}

/** A select over the categories or the statuses; the empty value is none. */
export function OrganizationSelect({
    id,
    field,
    value,
    onChange,
}: OrganizationSelectProps): ReactElement {
    return (
        <Select
            id={id}
            value={value}
            options={[
                {
                    value: '',
                    label:
                        field.key === 'status'
                            ? NO_STATUS_LABEL
                            : NO_CATEGORY_LABEL,
                },
                ...field.options.map((option) => ({
                    value: option,
                    label: field.optionLabels.get(option) ?? option,
                })),
            ]}
            onChange={onChange}
        />
    );
}
