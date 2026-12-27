import type { ReactElement } from 'react';

import { Button } from '../../../ui/Button';
import type { IconName } from '../../../ui/Icon';

interface RowActionButtonProps {
    readonly icon: IconName;
    readonly label: string;
    /** Names the row too, for a screen reader. */
    readonly fullLabel?: string | undefined;
    readonly disabled?: boolean | undefined;
    readonly onClick: () => void;
}

/** An action on one row of a table. */
export function RowActionButton({
    icon,
    label,
    fullLabel = label,
    disabled = false,
    onClick,
}: RowActionButtonProps): ReactElement {
    return (
        <Button
            variant="ghost"
            size="small"
            iconOnly
            leadingIcon={icon}
            aria-label={fullLabel}
            title={label}
            disabled={disabled}
            onClick={onClick}
        />
    );
}
