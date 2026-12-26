import { useLingui } from '@lingui/react/macro';
import type { ReactElement } from 'react';

import { HeaderActionButton } from '../../../layout/PageHeader';

/**
 * The buttons a default metadata field has in its page's header, for the category and
 * the status: drawn, but inert for now.
 */
export function OrganizationFieldActions(): ReactElement {
    const { t } = useLingui();

    return (
        <>
            <HeaderActionButton
                icon="edit"
                label={t({ id: 'common.edit', message: 'Edit' })}
                unavailable
            />
            <HeaderActionButton
                icon="toggle_off"
                label={t({ id: 'field.disable', message: 'Disable' })}
                unavailable
            />
            <HeaderActionButton
                icon="block"
                label={t({ id: 'field.block', message: 'Block' })}
                unavailable
            />
        </>
    );
}
