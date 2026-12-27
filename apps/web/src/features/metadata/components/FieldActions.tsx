import type { MetadataField } from '@coorpus/rest-contract';
import { useLingui } from '@lingui/react/macro';
import { useNavigate } from '@tanstack/react-router';
import { type ReactElement, useState } from 'react';

import { HeaderActionButton } from '../../../layout/PageHeader';
import { useGoBack } from '../../../lib/use-history-back';
import {
    activationLabel,
    canChangeField,
    removalLabel,
} from '../field-changes';
import { useFieldChanges } from '../use-field-changes';
import { ConfirmFieldDialog, type PendingRemoval } from './ConfirmFieldDialog';
import { EditFieldDialog } from './EditFieldDialog';

interface FieldActionsProps {
    readonly field: MetadataField;
    /** Called with what went wrong, and with null as an action starts. */
    readonly onError: (message: string | null) => void;
}

/**
 * What can be done to a field, as buttons in its page's header. An active
 * field is edited, deleted (a custom one) or disabled (a default one), and
 * blocked; any other field is only made active again.
 */
export function FieldActions({
    field,
    onError,
}: FieldActionsProps): ReactElement {
    const { t } = useLingui();
    const navigate = useNavigate();
    const goBack = useGoBack();
    const { saving, apply } = useFieldChanges(onError);
    const [editing, setEditing] = useState(false);
    const [pending, setPending] = useState<PendingRemoval | null>(null);

    const confirm = ({ fields, removal }: PendingRemoval): void => {
        void apply(fields, removal, async () => {
            if (removal === 'remove' && field.isCustom) {
                // The deleted field's page does not stay behind in history.
                await goBack(() => navigate({ to: '/fields', replace: true }));
            }
        });
    };

    if (field.state !== 'active') {
        return (
            <HeaderActionButton
                icon="check_circle"
                label={activationLabel([field])}
                disabled={saving}
                onClick={() => {
                    void apply([field], 'activate');
                }}
            />
        );
    }

    return (
        <>
            <HeaderActionButton
                icon="edit"
                label={t({ id: 'common.edit', message: 'Edit' })}
                disabled={saving}
                onClick={() => {
                    setEditing(true);
                }}
            />
            <HeaderActionButton
                icon={field.isCustom ? 'delete' : 'toggle_off'}
                label={removalLabel([field], 'remove')}
                disabled={saving || !canChangeField(field, 'remove')}
                onClick={() => {
                    setPending({ fields: [field], removal: 'remove' });
                }}
            />
            <HeaderActionButton
                icon="block"
                label={removalLabel([field], 'block')}
                disabled={saving || !canChangeField(field, 'block')}
                onClick={() => {
                    setPending({ fields: [field], removal: 'block' });
                }}
            />
            <EditFieldDialog
                field={editing ? field : null}
                onClose={() => {
                    setEditing(false);
                }}
            />
            <ConfirmFieldDialog
                pending={pending}
                onClose={() => {
                    setPending(null);
                }}
                onConfirm={confirm}
            />
        </>
    );
}
