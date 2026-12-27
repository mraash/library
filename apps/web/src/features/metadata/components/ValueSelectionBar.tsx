import { useLingui } from '@lingui/react/macro';
import type { ReactElement } from 'react';

import { SelectionAction, SelectionBar } from '../../../ui/SelectionBar';

interface ValueSelectionBarProps {
    readonly count: number;
    /** Absent where the values cannot be merged. */
    readonly onMerge?: (() => void) | undefined;
    readonly onDelete: () => void;
    readonly onClose: () => void;
}

/** Actions on the selected values of a field. */
export function ValueSelectionBar({
    count,
    onMerge,
    onDelete,
    onClose,
}: ValueSelectionBarProps): ReactElement {
    const { t } = useLingui();
    const emptyReason =
        count === 0
            ? t({ id: 'selection.empty', message: 'Nothing is selected' })
            : undefined;
    const singleReason =
        count === 1
            ? t({
                  id: 'field.values.merge.tooFew',
                  message: 'Only one value is selected',
              })
            : undefined;

    return (
        <SelectionBar count={count} onClose={onClose}>
            {onMerge === undefined ? null : (
                <SelectionAction
                    icon="merge"
                    label={t({ id: 'field.value.merge', message: 'Merge' })}
                    blockedReason={emptyReason ?? singleReason}
                    onClick={onMerge}
                />
            )}
            <SelectionAction
                icon="delete"
                label={t({ id: 'common.delete', message: 'Delete' })}
                blockedReason={emptyReason}
                onClick={onDelete}
            />
        </SelectionBar>
    );
}
