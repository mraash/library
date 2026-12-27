import { useLingui } from '@lingui/react/macro';
import type { ReactElement } from 'react';

import { HeaderActionButton } from '../../../layout/PageHeader';
import type { SelectMode } from '../../../lib/use-select-mode';

interface SelectButtonProps {
    readonly selectMode: SelectMode;
}

/** Turns select mode on and off, from the page's header. */
export function SelectButton({ selectMode }: SelectButtonProps): ReactElement {
    const { t } = useLingui();
    const { selecting, setSelecting } = selectMode;

    return (
        <HeaderActionButton
            icon="checklist"
            label={t({ id: 'catalog.select', message: 'Select' })}
            active={selecting}
            onClick={() => {
                setSelecting(!selecting);
            }}
        />
    );
}
