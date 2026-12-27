import type { MetadataField } from '@coorpus/rest-contract';
import { Trans, useLingui } from '@lingui/react/macro';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import type { ReactElement } from 'react';

import overlayStyles from '../../../ui/Overlay.module.css';
import { SelectionAction, SelectionBar } from '../../../ui/SelectionBar';
import {
    activationLabel,
    canChangeField,
    type FieldChange,
    removalLabel,
} from '../field-changes';

const MENU_OFFSET = 4;

interface FieldSelectionBarProps {
    /** The selected fields. */
    readonly fields: readonly MetadataField[];
    readonly saving: boolean;
    readonly onChange: (change: FieldChange) => void;
    readonly onClose: () => void;
}

/** Actions on the selected fields; each needs all of them to allow it. */
export function FieldSelectionBar({
    fields,
    saving,
    onChange,
    onClose,
}: FieldSelectionBarProps): ReactElement {
    const { t } = useLingui();

    const blockedReason = (change: FieldChange): string | undefined => {
        if (fields.length === 0) {
            return t({ id: 'selection.empty', message: 'Nothing is selected' });
        }

        return fields.every((field) => canChangeField(field, change))
            ? undefined
            : t({
                  id: 'fields.selection.notForAll',
                  message: 'Not possible for all the selected fields',
              });
    };

    return (
        <SelectionBar count={fields.length} onClose={onClose}>
            <DropdownMenu.Root modal={false}>
                <DropdownMenu.Trigger asChild>
                    <SelectionAction
                        icon="visibility"
                        label={t({
                            id: 'field.visibility',
                            message: 'Visibility',
                        })}
                        blockedReason={blockedReason('makeGlobal')}
                        disabled={saving}
                    />
                </DropdownMenu.Trigger>
                <DropdownMenu.Portal>
                    <DropdownMenu.Content
                        align="end"
                        sideOffset={MENU_OFFSET}
                        className={overlayStyles.panel}
                    >
                        <DropdownMenu.Item
                            className={overlayStyles.option}
                            onSelect={() => {
                                onChange('makeGlobal');
                            }}
                        >
                            <Trans id="field.visibility.global">
                                In all books
                            </Trans>
                        </DropdownMenu.Item>
                        <DropdownMenu.Item
                            className={overlayStyles.option}
                            onSelect={() => {
                                onChange('makeLocal');
                            }}
                        >
                            <Trans id="field.visibility.local">
                                Only where filled in
                            </Trans>
                        </DropdownMenu.Item>
                    </DropdownMenu.Content>
                </DropdownMenu.Portal>
            </DropdownMenu.Root>
            <SelectionAction
                icon="check_circle"
                label={activationLabel(fields)}
                blockedReason={blockedReason('activate')}
                disabled={saving}
                onClick={() => {
                    onChange('activate');
                }}
            />
            <SelectionAction
                icon={
                    fields.every((field) => field.isCustom)
                        ? 'delete'
                        : 'toggle_off'
                }
                label={removalLabel(fields, 'remove')}
                blockedReason={blockedReason('remove')}
                disabled={saving}
                onClick={() => {
                    onChange('remove');
                }}
            />
            <SelectionAction
                icon="block"
                label={removalLabel(fields, 'block')}
                blockedReason={blockedReason('block')}
                disabled={saving}
                onClick={() => {
                    onChange('block');
                }}
            />
        </SelectionBar>
    );
}
