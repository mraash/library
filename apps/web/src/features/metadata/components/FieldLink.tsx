import {
    isOrganizationFieldKey,
    type PinnedFieldKey,
} from '@coorpus/rest-contract';
import { Link } from '@tanstack/react-router';
import type { ComponentPropsWithoutRef, ReactElement } from 'react';

import { ORGANIZATION_FIELD_PAGES } from '../pinned-fields';

interface FieldLinkProps extends Pick<
    ComponentPropsWithoutRef<'a'>,
    'aria-current' | 'children' | 'className' | 'onClick'
> {
    readonly fieldKey: PinnedFieldKey;
}

/** Opens the field's values, or the category's or status's own page. */
export function FieldLink({ fieldKey, ...rest }: FieldLinkProps): ReactElement {
    return isOrganizationFieldKey(fieldKey) ? (
        <Link to={ORGANIZATION_FIELD_PAGES[fieldKey]} {...rest} />
    ) : (
        <Link to="/fields/$fieldKey" params={{ fieldKey }} {...rest} />
    );
}
