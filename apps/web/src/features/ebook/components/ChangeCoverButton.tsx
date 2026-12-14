import type { CoverPlacement, Ebook } from '@coorpus/rest-contract';
import { Trans, useLingui } from '@lingui/react/macro';
import * as AlertDialog from '@radix-ui/react-alert-dialog';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { type ReactElement, useRef, useState } from 'react';

import { classNames } from '../../../lib/class-names';
import { Button } from '../../../ui/Button';
import { Icon } from '../../../ui/Icon';
import overlayStyles from '../../../ui/Overlay.module.css';
import styles from './ChangeCoverButton.module.css';

/** The image types every e-book format can take as its cover. */
const COVER_MEDIA_TYPES: readonly string[] = ['image/jpeg', 'image/png'];

const MENU_OFFSET = 6;

/**
 * A new cover chosen in the form, written into the file on save; an empty
 * e-book keeps the image as it is.
 */
export interface CoverChange {
    readonly image: File;
    readonly placement: CoverPlacement;
}

interface ChangeCoverButtonProps {
    readonly ebook: Pick<Ebook, 'format' | 'coverPageAdded'>;
    readonly onChange: (change: CoverChange) => void;
}

/**
 * Chooses a new cover image. A PDF without an added cover page offers a
 * choice: replace the first page, or add a page before it, which asks for
 * confirmation first. Every other e-book, an empty one too, only replaces
 * its cover.
 */
export function ChangeCoverButton({
    ebook,
    onChange,
}: ChangeCoverButtonProps): ReactElement {
    const { t } = useLingui();
    const input = useRef<HTMLInputElement>(null);
    // Read when the browser hands over the file, after choose() opened it.
    const placement = useRef<CoverPlacement>('replace');
    const [confirmingAdd, setConfirmingAdd] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const choose = (chosen: CoverPlacement): void => {
        placement.current = chosen;
        input.current?.click();
    };

    const label = <Trans id="ebook.edit.changeCover">Change cover</Trans>;

    return (
        <div className={styles.root}>
            {ebook.format === 'pdf' && !ebook.coverPageAdded ? (
                <DropdownMenu.Root modal={false}>
                    <DropdownMenu.Trigger asChild>
                        <Button
                            variant="secondary"
                            leadingIcon="image"
                            fullWidth
                        >
                            {label}
                        </Button>
                    </DropdownMenu.Trigger>
                    <DropdownMenu.Portal>
                        <DropdownMenu.Content
                            align="center"
                            sideOffset={MENU_OFFSET}
                            className={classNames(
                                overlayStyles.panel,
                                styles.menu,
                            )}
                        >
                            <DropdownMenu.Item
                                className={overlayStyles.option}
                                onSelect={() => {
                                    choose('replace');
                                }}
                            >
                                <Icon name="image" />
                                <Trans id="ebook.edit.replaceFirstPage">
                                    Replace first page
                                </Trans>
                            </DropdownMenu.Item>
                            <DropdownMenu.Item
                                className={overlayStyles.option}
                                onSelect={() => {
                                    setConfirmingAdd(true);
                                }}
                            >
                                <Icon name="add_photo_alternate" />
                                <Trans id="ebook.edit.addCoverPage">
                                    Add cover page
                                </Trans>
                            </DropdownMenu.Item>
                        </DropdownMenu.Content>
                    </DropdownMenu.Portal>
                </DropdownMenu.Root>
            ) : (
                <Button
                    variant="secondary"
                    leadingIcon="image"
                    fullWidth
                    onClick={() => {
                        choose('replace');
                    }}
                >
                    {label}
                </Button>
            )}
            <input
                ref={input}
                type="file"
                accept={COVER_MEDIA_TYPES.join(',')}
                hidden
                onChange={(event) => {
                    const image = event.currentTarget.files?.[0];

                    // The same file may be chosen again after a change.
                    event.currentTarget.value = '';

                    if (image === undefined) {
                        return;
                    }

                    if (!COVER_MEDIA_TYPES.includes(image.type)) {
                        setError(
                            t({
                                id: 'ebook.edit.coverType',
                                message:
                                    'The cover must be a JPEG or PNG image',
                            }),
                        );

                        return;
                    }

                    setError(null);
                    onChange({ image, placement: placement.current });
                }}
            />
            {error === null ? null : (
                <p role="alert" className={styles.error}>
                    {error}
                </p>
            )}
            <AlertDialog.Root
                open={confirmingAdd}
                onOpenChange={setConfirmingAdd}
            >
                <AlertDialog.Portal>
                    <AlertDialog.Overlay className={overlayStyles.scrim} />
                    <AlertDialog.Content
                        className={classNames(
                            overlayStyles.dialog,
                            overlayStyles.dialogNarrow,
                        )}
                    >
                        <AlertDialog.Title
                            className={overlayStyles.dialogTitle}
                        >
                            <Trans id="ebook.edit.addCoverPage.title">
                                Add a cover page?
                            </Trans>
                        </AlertDialog.Title>
                        <AlertDialog.Description
                            className={overlayStyles.dialogDescription}
                        >
                            <Trans id="ebook.edit.addCoverPage.description">
                                On save, the image is added before the first
                                page of the PDF. From then on, the cover can
                                only be replaced.
                            </Trans>
                        </AlertDialog.Description>
                        <div className={overlayStyles.dialogFooter}>
                            <AlertDialog.Cancel asChild>
                                <Button variant="secondary">
                                    <Trans id="common.cancel">Cancel</Trans>
                                </Button>
                            </AlertDialog.Cancel>
                            <AlertDialog.Action asChild>
                                <Button
                                    onClick={() => {
                                        choose('add');
                                    }}
                                >
                                    <Trans id="ebook.edit.chooseImage">
                                        Choose image
                                    </Trans>
                                </Button>
                            </AlertDialog.Action>
                        </div>
                    </AlertDialog.Content>
                </AlertDialog.Portal>
            </AlertDialog.Root>
        </div>
    );
}
