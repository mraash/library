import { Trans, useLingui } from '@lingui/react/macro';
import * as Dialog from '@radix-ui/react-dialog';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { type ReactElement, useRef, useState } from 'react';

import { classNames } from '../../../lib/class-names';
import { toFormError } from '../../../lib/forms';
import { Button } from '../../../ui/Button';
import { Icon } from '../../../ui/Icon';
import overlayStyles from '../../../ui/Overlay.module.css';
import linkStyles from '../../../ui/TextLink.module.css';
import { sessionStore } from '../../auth/session.store';
import { METADATA_FIELDS_QUERY_KEY } from '../../metadata/metadata.queries';
import { invalidateOrganization } from '../../organization/organization.queries';
import { EBOOK_FILE_ACCEPT, EBOOK_FORMATS } from '../catalog';
import { createEbook, type EbookFormat } from '../ebook.api';
import { formatFileSize } from '../file-size';
import { isProtectedFileError, notifyFileRefused } from '../protected-file';
import styles from './AddEbooksDialog.module.css';
import { FormatBadge } from './FormatBadge';

type UploadStatus = 'waiting' | 'uploading' | 'done' | 'failed';

interface Upload {
    readonly key: number;
    readonly file: File;
    readonly status: UploadStatus;
    readonly error: string | null;
}

const DROP_ICON_SIZE = 24;
const ROW_ICON_SIZE = 18;

interface AddEbooksDialogProps {
    readonly open: boolean;
    readonly onOpenChange: (open: boolean) => void;
}

/**
 * Uploads dropped or picked files one after another, one e-book each, or
 * leads to the form of a new e-book with no file attached.
 */
export function AddEbooksDialog({
    open,
    onOpenChange,
}: AddEbooksDialogProps): ReactElement {
    const queryClient = useQueryClient();
    const navigate = useNavigate();
    const { t } = useLingui();
    const [uploads, setUploads] = useState<readonly Upload[]>([]);
    const [dragging, setDragging] = useState(false);
    const nextKey = useRef(0);
    const fileInput = useRef<HTMLInputElement>(null);

    const setStatus = (
        key: number,
        status: UploadStatus,
        error: string | null = null,
    ): void => {
        setUploads((current) =>
            current.map((upload) =>
                upload.key === key ? { ...upload, status, error } : upload,
            ),
        );
    };

    const addFiles = async (files: readonly File[]): Promise<void> => {
        const added: Upload[] = files.map((file) => ({
            key: nextKey.current++,
            file,
            status: 'waiting',
            error: null,
        }));

        setUploads((current) => [...current, ...added]);

        for (const upload of added) {
            if (formatOf(upload.file.name) === null) {
                setStatus(
                    upload.key,
                    'failed',
                    t({
                        id: 'upload.unsupportedFormat',
                        message: 'Unsupported format',
                    }),
                );
                continue;
            }

            setStatus(upload.key, 'uploading');

            try {
                await sessionStore.authorizedRequest((accessToken) =>
                    createEbook(upload.file, undefined, accessToken),
                );
                setStatus(upload.key, 'done');
                // A new e-book gets the default status.
                void invalidateOrganization(queryClient);
                // A file may bring custom fields along.
                void queryClient.invalidateQueries({
                    queryKey: METADATA_FIELDS_QUERY_KEY,
                });
            } catch (caught: unknown) {
                setStatus(upload.key, 'failed', toFormError(caught).message);

                if (isProtectedFileError(caught)) {
                    notifyFileRefused(upload.file.name, caught);
                }
            }
        }
    };

    return (
        <Dialog.Root
            open={open}
            onOpenChange={(next) => {
                if (!next) {
                    setUploads([]);
                }

                onOpenChange(next);
            }}
        >
            <Dialog.Portal>
                <Dialog.Overlay className={overlayStyles.scrim} />
                <Dialog.Content
                    className={overlayStyles.dialog}
                    aria-describedby={undefined}
                >
                    <div className={overlayStyles.dialogHeader}>
                        <Dialog.Title className={overlayStyles.dialogTitle}>
                            <Trans id="catalog.addEbooks">Add books</Trans>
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
                    <div
                        className={classNames(
                            styles.dropzone,
                            dragging && styles.dragging,
                        )}
                        onDragOver={(event) => {
                            event.preventDefault();
                            setDragging(true);
                        }}
                        onDragLeave={() => {
                            setDragging(false);
                        }}
                        onDrop={(event) => {
                            event.preventDefault();
                            setDragging(false);
                            void addFiles([...event.dataTransfer.files]);
                        }}
                    >
                        <Icon
                            name="upload"
                            size={DROP_ICON_SIZE}
                            className={styles.dropIcon}
                        />
                        <span className={styles.dropTitle}>
                            <Trans id="upload.dropFiles">Drop files here</Trans>
                        </span>
                        <span className={styles.dropAlternative}>
                            <Trans id="upload.browse">
                                or{' '}
                                <button
                                    type="button"
                                    className={linkStyles.link}
                                    onClick={() => {
                                        fileInput.current?.click();
                                    }}
                                >
                                    browse
                                </button>
                            </Trans>
                        </span>
                        <span className={styles.formats}>
                            {EBOOK_FORMATS.join(', ')}
                        </span>
                        <input
                            ref={fileInput}
                            type="file"
                            multiple
                            accept={EBOOK_FILE_ACCEPT}
                            className={styles.fileInput}
                            onChange={(event) => {
                                const files = [...(event.target.files ?? [])];

                                event.target.value = '';
                                void addFiles(files);
                            }}
                        />
                    </div>
                    {uploads.length === 0 ? null : (
                        <ul className={styles.uploads}>
                            {uploads.map((upload) => (
                                <UploadRow key={upload.key} upload={upload} />
                            ))}
                        </ul>
                    )}
                    <div className={styles.footer}>
                        <Button
                            variant="ghost"
                            leadingIcon="note_add"
                            className={styles.createEmpty}
                            onClick={() => {
                                setUploads([]);
                                onOpenChange(false);
                                void navigate({ to: '/new-book' });
                            }}
                        >
                            <Trans id="catalog.createEmptyEbook">
                                Create empty book
                            </Trans>
                        </Button>
                        <span className={styles.spacer} />
                        <Dialog.Close asChild>
                            <Button>
                                <Trans id="common.done">Done</Trans>
                            </Button>
                        </Dialog.Close>
                    </div>
                </Dialog.Content>
            </Dialog.Portal>
        </Dialog.Root>
    );
}

function UploadRow({ upload }: { readonly upload: Upload }): ReactElement {
    const extension = extensionOf(upload.file.name);

    return (
        <li className={styles.upload}>
            <Icon
                name="draft"
                size={ROW_ICON_SIZE}
                className={styles.fileIcon}
            />
            <span className={styles.fileName}>{upload.file.name}</span>
            {extension === null ? null : <FormatBadge format={extension} />}
            <span className={styles.spacer} />
            <UploadState upload={upload} />
        </li>
    );
}

function UploadState({ upload }: { readonly upload: Upload }): ReactElement {
    const { t } = useLingui();
    const filename = upload.file.name;

    switch (upload.status) {
        case 'waiting':
            return (
                <span className={styles.size}>
                    {formatFileSize(upload.file.size)}
                </span>
            );
        case 'uploading':
            return (
                <span
                    role="progressbar"
                    aria-label={t({
                        id: 'upload.uploading',
                        message: `Uploading ${filename}`,
                    })}
                    className={styles.progress}
                />
            );
        case 'done':
            return (
                <>
                    <span className={styles.size}>
                        {formatFileSize(upload.file.size)}
                    </span>
                    <Icon
                        name="check_circle"
                        size={ROW_ICON_SIZE}
                        className={styles.done}
                    />
                </>
            );
        case 'failed':
            return (
                <>
                    <span className={styles.failure} title={upload.error ?? ''}>
                        {upload.error}
                    </span>
                    <Icon
                        name="error"
                        size={ROW_ICON_SIZE}
                        className={styles.failed}
                    />
                </>
            );
    }
}

function extensionOf(filename: string): string | null {
    const dot = filename.lastIndexOf('.');

    return dot <= 0 ? null : filename.slice(dot + 1).toLowerCase();
}

function formatOf(filename: string): EbookFormat | null {
    const extension = extensionOf(filename);

    return EBOOK_FORMATS.find((format) => format === extension) ?? null;
}
