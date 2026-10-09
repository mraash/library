import { NO_STATUS_LABEL } from '@coorpus/rest-contract';
import type { ComponentPropsWithRef, ReactElement } from 'react';

import { Select } from '../../../ui/Select';
import type { OrganizationField } from '../organization-fields';

/** What the empty option reads: no category, or the "-" status. */
const NO_CATEGORY_LABEL = '—';

interface OrganizationSelectProps extends ComponentPropsWithRef<'select'> {
    readonly field: OrganizationField;
}

/** A select over the categories or the statuses; the empty value is none. */
export function OrganizationSelect({
    field,
    ...rest
}: OrganizationSelectProps): ReactElement {
    return (
        <Select {...rest}>
            <option value="">
                {field.key === 'status' ? NO_STATUS_LABEL : NO_CATEGORY_LABEL}
            </option>
            {field.options.map((id) => (
                <option key={id} value={id}>
                    {field.optionLabels.get(id) ?? id}
                </option>
            ))}
        </Select>
    );
}
