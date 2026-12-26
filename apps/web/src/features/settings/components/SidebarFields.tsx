import { Trans, useLingui } from '@lingui/react/macro';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import type { ReactElement } from 'react';

import { classNames } from '../../../lib/class-names';
import { toFormError } from '../../../lib/forms';
import { Button } from '../../../ui/Button';
import overlayStyles from '../../../ui/Overlay.module.css';
import {
    useMetadataFields,
    usePinnedFieldKeys,
    useTogglePinnedField,
} from '../../metadata/metadata.queries';
import {
    type PinnableField,
    pinnableFields,
    pinnedFields,
} from '../../metadata/pinned-fields';
import styles from './SidebarFields.module.css';

const MENU_OFFSET = 4;

/** The fields pinned in the sidebar; each change is saved at once. */
export function SidebarFields(): ReactElement {
    const metadataFields = useMetadataFields();
    const pinnedKeys = usePinnedFieldKeys();
    const toggle = useTogglePinnedField();
    const error = metadataFields.error ?? pinnedKeys.error ?? toggle.error;

    const fields = pinnableFields(metadataFields.data ?? []);
    const keys = pinnedKeys.data ?? [];
    const pinned = pinnedFields(keys, fields);
    const unpinned = fields.filter((field) => !keys.includes(field.key));

    const toggleField = (field: PinnableField): void => {
        toggle.mutate(field.key);
    };

    return (
        <>
            {error === null ? null : (
                <p role="alert" className={styles.error}>
                    {toFormError(error).message}
                </p>
            )}
            {metadataFields.isPending || pinnedKeys.isPending ? (
                <p className={styles.notice}>
                    <Trans id="common.loading">Loading…</Trans>
                </p>
            ) : null}
            {metadataFields.data === undefined ||
            pinnedKeys.data === undefined ? null : (
                <>
                    {pinned.length === 0 ? null : (
                        <ul className={styles.list}>
                            {pinned.map((field) => (
                                <PinnedFieldRow
                                    key={field.key}
                                    field={field}
                                    onRemove={toggleField}
                                />
                            ))}
                        </ul>
                    )}
                    {unpinned.length === 0 ? null : (
                        <PinFieldMenu fields={unpinned} onPin={toggleField} />
                    )}
                </>
            )}
        </>
    );
}

interface PinnedFieldRowProps {
    readonly field: PinnableField;
    readonly onRemove: (field: PinnableField) => void;
}

function PinnedFieldRow({
    field,
    onRemove,
}: PinnedFieldRowProps): ReactElement {
    const { t } = useLingui();

    return (
        <li className={styles.row}>
            <span className={styles.name}>{field.name}</span>
            <Button
                variant="ghost"
                size="small"
                iconOnly
                leadingIcon="close"
                aria-label={t({
                    id: 'settings.sidebar.removeNamed',
                    message: `Remove ${field.name}`,
                })}
                onClick={() => {
                    onRemove(field);
                }}
            />
        </li>
    );
}

interface PinFieldMenuProps {
    /** The fields that are not pinned yet. */
    readonly fields: readonly PinnableField[];
    readonly onPin: (field: PinnableField) => void;
}

function PinFieldMenu({ fields, onPin }: PinFieldMenuProps): ReactElement {
    return (
        <DropdownMenu.Root modal={false}>
            <DropdownMenu.Trigger asChild>
                <Button
                    variant="ghost"
                    leadingIcon="add"
                    className={styles.addButton}
                >
                    <Trans id="fields.add">Add field</Trans>
                </Button>
            </DropdownMenu.Trigger>
            <DropdownMenu.Portal>
                <DropdownMenu.Content
                    align="start"
                    sideOffset={MENU_OFFSET}
                    className={classNames(overlayStyles.panel, styles.menu)}
                >
                    <DropdownMenu.Group className={styles.options}>
                        {fields.map((field) => (
                            <DropdownMenu.Item
                                key={field.key}
                                className={overlayStyles.option}
                                onSelect={() => {
                                    onPin(field);
                                }}
                            >
                                <span className={styles.name}>
                                    {field.name}
                                </span>
                            </DropdownMenu.Item>
                        ))}
                    </DropdownMenu.Group>
                </DropdownMenu.Content>
            </DropdownMenu.Portal>
        </DropdownMenu.Root>
    );
}
