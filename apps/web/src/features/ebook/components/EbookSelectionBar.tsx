import { useLingui } from '@lingui/react/macro';
import type { ReactElement } from 'react';

import { SelectionAction, SelectionBar } from '../../../ui/SelectionBar';
import { MAX_DOWNLOAD_MANY } from '../catalog';

interface EbookSelectionBarProps {
    readonly count: number;
    readonly onEdit: () => void;
    readonly onSetStatus: () => void;
    readonly onSetCategory: () => void;
    readonly onDownload: () => void;
    readonly onDelete: () => void;
    readonly onClose: () => void;
}

/** Actions on the e-books picked in select mode. */
export function EbookSelectionBar({
    count,
    onEdit,
    onSetStatus,
    onSetCategory,
    onDownload,
    onDelete,
    onClose,
}: EbookSelectionBarProps): ReactElement {
    const { t } = useLingui();
    const emptyReason =
        count === 0
            ? t({ id: 'selection.empty', message: 'Nothing is selected' })
            : undefined;
    const limit = String(MAX_DOWNLOAD_MANY);
    const downloadBlockedReason =
        count > MAX_DOWNLOAD_MANY
            ? t({
                  id: 'selection.downloadLimit',
                  message: `At most ${limit} books can be downloaded at once`,
              })
            : undefined;

    return (
        <SelectionBar count={count} onClose={onClose}>
            <SelectionAction
                icon="edit"
                label={t({ id: 'common.edit', message: 'Edit' })}
                blockedReason={emptyReason}
                onClick={onEdit}
            />
            <SelectionAction
                icon="label"
                label={t({ id: 'selection.setStatus', message: 'Set status' })}
                blockedReason={emptyReason}
                onClick={onSetStatus}
            />
            <SelectionAction
                icon="folder"
                label={t({
                    id: 'selection.setCategory',
                    message: 'Set category',
                })}
                blockedReason={emptyReason}
                onClick={onSetCategory}
            />
            <SelectionAction
                icon="download"
                label={t({ id: 'common.download', message: 'Download' })}
                blockedReason={emptyReason ?? downloadBlockedReason}
                onClick={onDownload}
            />
            <SelectionAction
                icon="delete"
                label={t({ id: 'common.delete', message: 'Delete' })}
                blockedReason={emptyReason}
                onClick={onDelete}
            />
        </SelectionBar>
    );
}
