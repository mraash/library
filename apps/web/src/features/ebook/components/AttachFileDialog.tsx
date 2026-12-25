import type {
    CoverPlacement,
    Ebook,
    FileMetadataPreview,
    MetadataField,
} from '@coorpus/rest-contract';
import { Trans, useLingui } from '@lingui/react/macro';
import * as Dialog from '@radix-ui/react-dialog';
import { useQuery } from '@tanstack/react-query';
import { type ReactElement, type ReactNode, useId, useState } from 'react';

import { classNames } from '../../../lib/class-names';
import { toFormError } from '../../../lib/forms';
import { Button } from '../../../ui/Button';
import { Icon } from '../../../ui/Icon';
import overlayStyles from '../../../ui/Overlay.module.css';
import { Radio } from '../../../ui/Radio';
import { sessionStore } from '../../auth/session.store';
import { useMetadataFields } from '../../metadata/metadata.queries';
import {
    allFrom,
    asksForCover,
    asksForPlacement,
    type AttachSelection,
    dataUrlToBlob,
    initialSelection,
    selectAll,
    toAttachChoices,
    valueChoices,
    type ValueSource,
} from '../attach-file';
import { attachEbookFile, previewEbookFile } from '../ebook.api';
import { isProtectedFileError, notifyFileRefused } from '../protected-file';
import styles from './AttachFileDialog.module.css';
import { EbookCover } from './EbookCover';
import { FormatBadge } from './FormatBadge';

const FILE_ICON_SIZE = 18;

/** A file the user picked to attach; a new pick gets a new key. */
export interface PickedFile {
    readonly key: number;
    readonly file: File;
}

interface AttachFileDialogProps {
    /** An empty e-book. */
    readonly ebook: Ebook;
    /** The dialog is open while there is a file. */
    readonly picked: PickedFile | null;
    readonly onClose: () => void;
    readonly onAttached: (ebook: Ebook) => Promise<void>;
}

/**
 * Attaches a file to an empty e-book (E-06). The file is read first, then
 * its metadata is shown next to the saved metadata, field by field, with the
 * cover when both have one; the user chooses which to keep.
 */
export function AttachFileDialog({
    ebook,
    picked,
    onClose,
    onAttached,
}: AttachFileDialogProps): ReactElement {
    const { t } = useLingui();

    return (
        <Dialog.Root
            open={picked !== null}
            onOpenChange={(open) => {
                if (!open) {
                    onClose();
                }
            }}
        >
            <Dialog.Portal>
                <Dialog.Overlay className={overlayStyles.scrim} />
                <Dialog.Content
                    className={classNames(overlayStyles.dialog, styles.dialog)}
                    aria-describedby={undefined}
                >
                    <div className={overlayStyles.dialogHeader}>
                        <Dialog.Title className={overlayStyles.dialogTitle}>
                            <Trans id="ebook.attach.title">
                                Which metadata to keep?
                            </Trans>
                        </Dialog.Title>
                        <Dialog.Close asChild>
                            <Button
                                variant="ghost"
                                size="small"
                                iconOnly
                                leadingIcon="close"
                                aria-label={t({
                                    id: 'common.close',
                                    message: 'Close',
                                })}
                            />
                        </Dialog.Close>
                    </div>
                    {picked === null ? null : (
                        <PickedFileContent
                            key={picked.key}
                            ebook={ebook}
                            picked={picked}
                            onRefused={onClose}
                            onAttached={onAttached}
                        />
                    )}
                </Dialog.Content>
            </Dialog.Portal>
        </Dialog.Root>
    );
}

interface PickedFileContentProps {
    readonly ebook: Ebook;
    readonly picked: PickedFile;
    /** The file is encrypted or signed; the user has been told. */
    readonly onRefused: () => void;
    readonly onAttached: (ebook: Ebook) => Promise<void>;
}

/** Reads the file, then offers the choices; a new file starts over. */
function PickedFileContent({
    ebook,
    picked,
    onRefused,
    onAttached,
}: PickedFileContentProps): ReactElement {
    const fields = useMetadataFields();

    const readFile = async (): Promise<FileMetadataPreview> => {
        try {
            return await sessionStore.authorizedRequest((accessToken) =>
                previewEbookFile(ebook.id, picked.file, accessToken),
            );
        } catch (caught: unknown) {
            if (isProtectedFileError(caught)) {
                notifyFileRefused(picked.file.name, caught);
                onRefused();
            }

            throw caught;
        }
    };

    const preview = useQuery({
        queryKey: ['ebook-file-preview', ebook.id, picked.key],
        queryFn: readFile,
        // The file is read once per pick, and forgotten with the dialog.
        staleTime: Infinity,
        gcTime: 0,
        retry: false,
        refetchOnWindowFocus: false,
    });

    let content: ReactElement;

    if (preview.error !== null) {
        content = (
            <>
                <p role="alert" className={styles.error}>
                    {toFormError(preview.error).message}
                </p>
                <div className={overlayStyles.dialogFooter}>
                    <Dialog.Close asChild>
                        <Button variant="secondary">
                            <Trans id="common.close">Close</Trans>
                        </Button>
                    </Dialog.Close>
                </div>
            </>
        );
    } else if (preview.data === undefined || fields.data === undefined) {
        content = (
            <div className={styles.reading}>
                <Trans id="ebook.attach.reading">Reading the file…</Trans>
                <span role="progressbar" className={styles.progress} />
            </div>
        );
    } else {
        content = (
            <ChoiceForm
                ebook={ebook}
                file={picked.file}
                preview={preview.data}
                fields={fields.data}
                onAttached={onAttached}
            />
        );
    }

    return (
        <>
            <p className={styles.file}>
                <Icon name="draft" size={FILE_ICON_SIZE} />
                <span className={styles.fileName}>{picked.file.name}</span>
                {preview.data === undefined ? null : (
                    <FormatBadge format={preview.data.format} />
                )}
            </p>
            {content}
        </>
    );
}

interface ChoiceFormProps {
    readonly ebook: Ebook;
    readonly file: File;
    readonly preview: FileMetadataPreview;
    readonly fields: readonly MetadataField[];
    readonly onAttached: (ebook: Ebook) => Promise<void>;
}

function ChoiceForm({
    ebook,
    file,
    preview,
    fields,
    onAttached,
}: ChoiceFormProps): ReactElement {
    const { t } = useLingui();
    const name = useId();
    // Worked out once: fields refetched while the dialog is open must not
    // move the rows under the user's choices.
    const [choices] = useState(() => valueChoices(ebook, preview, fields));
    const coverAsked = asksForCover(ebook, preview);
    const [selection, setSelection] = useState<AttachSelection>(() =>
        initialSelection(choices),
    );
    const [attaching, setAttaching] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const placementAsked = asksForPlacement(ebook, preview, selection.cover);

    const choose = (id: string, source: ValueSource): void => {
        setSelection((current) => ({
            ...current,
            values: { ...current.values, [id]: source },
        }));
    };

    const attach = async (): Promise<void> => {
        setAttaching(true);
        setError(null);

        try {
            const attached = await sessionStore.authorizedRequest(
                (accessToken) =>
                    attachEbookFile(
                        ebook.id,
                        file,
                        toAttachChoices(selection, choices),
                        accessToken,
                    ),
            );

            await onAttached(attached);
        } catch (caught: unknown) {
            setError(toFormError(caught).message);
            setAttaching(false);
        }
    };

    return (
        <>
            {choices.length === 0 && !coverAsked ? (
                <p className={styles.nothing}>
                    <Trans id="ebook.attach.nothingDiffers">
                        The file holds nothing that differs from the saved
                        metadata.
                    </Trans>
                </p>
            ) : (
                <div className={styles.table}>
                    <div className={classNames(styles.row, styles.headerRow)}>
                        <span>
                            <Trans id="ebook.attach.field">Field</Trans>
                        </span>
                        <SourceHeader
                            name={`${name}-all`}
                            checked={allFrom(
                                selection,
                                choices,
                                coverAsked,
                                'saved',
                            )}
                            onSelect={() => {
                                setSelection(
                                    selectAll(selection, choices, 'saved'),
                                );
                            }}
                        >
                            <Trans id="ebook.attach.saved">Saved</Trans>
                        </SourceHeader>
                        <SourceHeader
                            name={`${name}-all`}
                            checked={allFrom(
                                selection,
                                choices,
                                coverAsked,
                                'file',
                            )}
                            onSelect={() => {
                                setSelection(
                                    selectAll(selection, choices, 'file'),
                                );
                            }}
                        >
                            <Trans id="ebook.attach.fromFile">From file</Trans>
                        </SourceHeader>
                    </div>
                    {choices.map((choice) => (
                        <ChoiceRow
                            key={choice.id}
                            name={`${name}-${choice.id}`}
                            label={choice.label}
                            value={selection.values[choice.id] ?? 'saved'}
                            saved={<ValueText text={choice.saved} />}
                            file={<ValueText text={choice.file} />}
                            onChange={(source) => {
                                choose(choice.id, source);
                            }}
                        />
                    ))}
                    {coverAsked && preview.cover !== null ? (
                        <ChoiceRow
                            name={`${name}-cover`}
                            label={t({
                                id: 'ebook.attach.cover',
                                message: 'Cover',
                            })}
                            value={selection.cover}
                            saved={
                                <>
                                    <EbookCover ebook={ebook} size="mini" />
                                    <span className={styles.value}>
                                        <Trans id="ebook.attach.savedCover">
                                            Saved cover
                                        </Trans>
                                    </span>
                                </>
                            }
                            file={
                                <>
                                    <FileCover
                                        ebook={ebook}
                                        dataUrl={preview.cover}
                                    />
                                    <span className={styles.value}>
                                        <Trans id="ebook.attach.fileCover">
                                            Cover from file
                                        </Trans>
                                    </span>
                                </>
                            }
                            onChange={(cover) => {
                                setSelection((current) => ({
                                    ...current,
                                    cover,
                                }));
                            }}
                        />
                    ) : null}
                </div>
            )}
            {placementAsked ? (
                <PlacementChoice
                    name={`${name}-placement`}
                    value={selection.coverPlacement}
                    onChange={(coverPlacement) => {
                        setSelection((current) => ({
                            ...current,
                            coverPlacement,
                        }));
                    }}
                />
            ) : null}
            {error === null ? null : (
                <p role="alert" className={styles.error}>
                    {error}
                </p>
            )}
            <div className={overlayStyles.dialogFooter}>
                <Dialog.Close asChild>
                    <Button variant="secondary" disabled={attaching}>
                        <Trans id="common.cancel">Cancel</Trans>
                    </Button>
                </Dialog.Close>
                <Button
                    disabled={attaching}
                    onClick={() => {
                        void attach();
                    }}
                >
                    <Trans id="ebook.attachFile">Attach file</Trans>
                </Button>
            </div>
        </>
    );
}

interface SourceHeaderProps {
    readonly name: string;
    readonly checked: boolean;
    readonly onSelect: () => void;
    readonly children: ReactNode;
}

/** A column heading that chooses its column for every row. */
function SourceHeader({
    name,
    checked,
    onSelect,
    children,
}: SourceHeaderProps): ReactElement {
    return (
        <label className={styles.choice}>
            <Radio name={name} checked={checked} onChange={onSelect} />
            {children}
        </label>
    );
}

interface ChoiceRowProps {
    readonly name: string;
    readonly label: string;
    readonly value: ValueSource;
    readonly saved: ReactNode;
    readonly file: ReactNode;
    readonly onChange: (source: ValueSource) => void;
}

function ChoiceRow({
    name,
    label,
    value,
    saved,
    file,
    onChange,
}: ChoiceRowProps): ReactElement {
    return (
        <div role="radiogroup" aria-label={label} className={styles.row}>
            <span className={styles.fieldName}>{label}</span>
            <label className={styles.choice}>
                <Radio
                    name={name}
                    checked={value === 'saved'}
                    onChange={() => {
                        onChange('saved');
                    }}
                />
                {saved}
            </label>
            <label className={styles.choice}>
                <Radio
                    name={name}
                    checked={value === 'file'}
                    onChange={() => {
                        onChange('file');
                    }}
                />
                {file}
            </label>
        </div>
    );
}

function ValueText({ text }: { readonly text: string | null }): ReactElement {
    return text === null ? (
        <span className={styles.missing}>—</span>
    ) : (
        <span className={styles.value} title={text}>
            {text}
        </span>
    );
}

/** The file's cover, drawn as every other cover is. */
function FileCover({
    ebook,
    dataUrl,
}: {
    readonly ebook: Ebook;
    readonly dataUrl: string;
}): ReactElement {
    const [image] = useState(() => dataUrlToBlob(dataUrl));

    return <EbookCover ebook={ebook} size="mini" preview={image} />;
}

interface PlacementChoiceProps {
    readonly name: string;
    readonly value: CoverPlacement;
    readonly onChange: (placement: CoverPlacement) => void;
}

/** How a saved cover goes into a PDF: as a new first page, or in its place. */
function PlacementChoice({
    name,
    value,
    onChange,
}: PlacementChoiceProps): ReactElement {
    return (
        <fieldset className={styles.placement}>
            <legend className={styles.placementLegend}>
                <Trans id="ebook.attach.placement">
                    The saved cover goes into the PDF as
                </Trans>
            </legend>
            <label className={styles.placementOption}>
                <Radio
                    name={name}
                    checked={value === 'add'}
                    onChange={() => {
                        onChange('add');
                    }}
                />
                <Trans id="ebook.edit.addCoverPage">Add cover page</Trans>
            </label>
            <label className={styles.placementOption}>
                <Radio
                    name={name}
                    checked={value === 'replace'}
                    onChange={() => {
                        onChange('replace');
                    }}
                />
                <Trans id="ebook.edit.replaceFirstPage">
                    Replace first page
                </Trans>
            </label>
            <p className={styles.placementDescription}>
                {value === 'add' ? (
                    <Trans id="ebook.attach.addCoverPage.description">
                        The image is added before the first page of the PDF.
                        From then on, the cover can only be replaced.
                    </Trans>
                ) : (
                    <Trans id="ebook.attach.replaceFirstPage.description">
                        The image takes the place of the first page of the PDF.
                    </Trans>
                )}
            </p>
        </fieldset>
    );
}
