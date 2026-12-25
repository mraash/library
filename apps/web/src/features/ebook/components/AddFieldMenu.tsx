import type { MetadataField } from '@coorpus/rest-contract';
import { Trans } from '@lingui/react/macro';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { type ReactElement, useState } from 'react';

import { classNames } from '../../../lib/class-names';
import { Button } from '../../../ui/Button';
import { Icon } from '../../../ui/Icon';
import overlayStyles from '../../../ui/Overlay.module.css';
import { CreateFieldDialog } from '../../metadata/components/CreateFieldDialog';
import styles from './AddFieldMenu.module.css';

const MENU_OFFSET = 4;

interface AddFieldMenuProps {
    /** The local fields the form does not show yet. */
    readonly fields: readonly MetadataField[];
    /** Called with the field chosen, or with the one just created. */
    readonly onAdd: (field: MetadataField) => void;
}

/**
 * Adds a field to the form: a local one the e-book has no value in, or a
 * new one. With no local field left to choose, it creates one directly.
 */
export function AddFieldMenu({
    fields,
    onAdd,
}: AddFieldMenuProps): ReactElement {
    const [creating, setCreating] = useState(false);
    const label = <Trans id="fields.add">Add field</Trans>;

    return (
        <>
            {fields.length === 0 ? (
                <Button
                    variant="ghost"
                    leadingIcon="add"
                    className={styles.button}
                    onClick={() => {
                        setCreating(true);
                    }}
                >
                    {label}
                </Button>
            ) : (
                <DropdownMenu.Root modal={false}>
                    <DropdownMenu.Trigger asChild>
                        <Button
                            variant="ghost"
                            leadingIcon="add"
                            className={styles.button}
                        >
                            {label}
                        </Button>
                    </DropdownMenu.Trigger>
                    <DropdownMenu.Portal>
                        <DropdownMenu.Content
                            align="start"
                            sideOffset={MENU_OFFSET}
                            className={classNames(
                                overlayStyles.panel,
                                styles.menu,
                            )}
                        >
                            <DropdownMenu.Item
                                className={overlayStyles.option}
                                onSelect={() => {
                                    setCreating(true);
                                }}
                            >
                                <Icon name="add" />
                                <Trans id="ebook.edit.newField">
                                    New field
                                </Trans>
                            </DropdownMenu.Item>
                            <DropdownMenu.Separator
                                className={overlayStyles.separator}
                            />
                            <DropdownMenu.Group className={styles.fields}>
                                {fields.map((field) => (
                                    <DropdownMenu.Item
                                        key={field.key}
                                        className={overlayStyles.option}
                                        onSelect={() => {
                                            onAdd(field);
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
            )}
            <CreateFieldDialog
                open={creating}
                onOpenChange={setCreating}
                onCreated={onAdd}
            />
        </>
    );
}
