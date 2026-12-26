import type { MetadataField, MetadataFieldState } from '@coorpus/rest-contract';
import { useLingui } from '@lingui/react/macro';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { type ReactElement, useState } from 'react';

import { HeaderActionButton } from '../../../layout/PageHeader';
import { toFormError } from '../../../lib/forms';
import { useGoBack } from '../../../lib/use-history-back';
import { sessionStore } from '../../auth/session.store';
import { deleteMetadataField, updateMetadataField } from '../metadata.api';
import {
    METADATA_FIELDS_QUERY_KEY,
    PINNED_FIELDS_QUERY_KEY,
} from '../metadata.queries';
import { ConfirmFieldDialog, type FieldRemoval } from './ConfirmFieldDialog';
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
    const queryClient = useQueryClient();
    const navigate = useNavigate();
    const goBack = useGoBack();
    const [editing, setEditing] = useState(false);
    const [confirming, setConfirming] = useState<FieldRemoval | null>(null);
    const [saving, setSaving] = useState(false);
    // The title is always active.
    const isTitle = field.key === 'title';

    const refresh = async (): Promise<void> => {
        await Promise.all([
            queryClient.invalidateQueries({
                queryKey: METADATA_FIELDS_QUERY_KEY,
            }),
            queryClient.invalidateQueries({
                queryKey: PINNED_FIELDS_QUERY_KEY,
            }),
            queryClient.invalidateQueries({ queryKey: ['ebooks'] }),
        ]);
    };

    const run = async (action: () => Promise<void>): Promise<void> => {
        onError(null);
        setSaving(true);

        try {
            await action();
            await refresh();
        } catch (caught: unknown) {
            onError(toFormError(caught).message);
        } finally {
            setSaving(false);
        }
    };

    const changeState = async (state: MetadataFieldState): Promise<void> => {
        await sessionStore.authorizedRequest((accessToken) =>
            updateMetadataField(field.key, { state }, accessToken),
        );
    };

    const remove = async (): Promise<void> => {
        await sessionStore.authorizedRequest((accessToken) =>
            deleteMetadataField(field.key, accessToken),
        );
        // The deleted field's page does not stay behind in history.
        await goBack(() => navigate({ to: '/fields', replace: true }));
    };

    const confirm = (removal: FieldRemoval): void => {
        switch (removal) {
            case 'delete':
                void run(remove);
                break;
            case 'disable':
                void run(() => changeState('disabled'));
                break;
            case 'block':
                void run(() => changeState('blocked'));
                break;
        }
    };

    if (field.state !== 'active') {
        return (
            <HeaderActionButton
                icon="check_circle"
                label={
                    field.state === 'disabled'
                        ? t({ id: 'field.enable', message: 'Enable' })
                        : t({ id: 'field.unblock', message: 'Unblock' })
                }
                disabled={saving}
                onClick={() => {
                    void run(() => changeState('active'));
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
            {field.isCustom ? (
                <HeaderActionButton
                    icon="delete"
                    label={t({ id: 'common.delete', message: 'Delete' })}
                    disabled={saving}
                    onClick={() => {
                        setConfirming('delete');
                    }}
                />
            ) : (
                <HeaderActionButton
                    icon="toggle_off"
                    label={t({ id: 'field.disable', message: 'Disable' })}
                    disabled={saving || isTitle}
                    onClick={() => {
                        setConfirming('disable');
                    }}
                />
            )}
            <HeaderActionButton
                icon="block"
                label={t({ id: 'field.block', message: 'Block' })}
                disabled={saving || isTitle}
                onClick={() => {
                    setConfirming('block');
                }}
            />
            <EditFieldDialog
                field={editing ? field : null}
                onClose={() => {
                    setEditing(false);
                }}
            />
            <ConfirmFieldDialog
                fieldName={field.name}
                removal={confirming}
                onClose={() => {
                    setConfirming(null);
                }}
                onConfirm={confirm}
            />
        </>
    );
}
