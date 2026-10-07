import type { Ebook } from '@coorpus/rest-contract';
import { Link } from '@tanstack/react-router';
import type { ReactElement } from 'react';

import { Button } from '../../../ui/Button';
import { DeleteEbookDialog } from './DeleteEbookDialog';
import styles from './EbookListItem.module.css';

const BYTES_PER_KILOBYTE = 1024;

interface EbookListItemProps {
    readonly ebook: Ebook;
    readonly selected: boolean;
    readonly onToggleSelected: () => void;
    readonly onDownload: () => void;
    readonly onDelete: () => void;
}

export function EbookListItem({
    ebook,
    selected,
    onToggleSelected,
    onDownload,
    onDelete,
}: EbookListItemProps): ReactElement {
    return (
        <li className={styles.row}>
            <input
                type="checkbox"
                aria-label={`Select ${ebook.title}`}
                checked={selected}
                onChange={onToggleSelected}
            />
            <Link
                to="/ebooks/$ebookId"
                params={{ ebookId: ebook.id }}
                className={styles.title}
            >
                {ebook.title}
            </Link>
            {ebook.format === null ? null : (
                <span className={styles.badge}>
                    {ebook.format.toUpperCase()}
                </span>
            )}
            <span className={styles.size}>{formatSize(ebook.fileSizeBytes)}</span>
            <div className={styles.actions}>
                <Button variant="secondary" onClick={onDownload}>
                    Download
                </Button>
                <DeleteEbookDialog title={ebook.title} onConfirm={onDelete}>
                    <Button variant="secondary">Delete</Button>
                </DeleteEbookDialog>
            </div>
        </li>
    );
}

function formatSize(bytes: number | null): string {
    if (bytes === null) {
        return '';
    }

    const kilobytes = bytes / BYTES_PER_KILOBYTE;

    if (kilobytes < BYTES_PER_KILOBYTE) {
        return `${kilobytes.toFixed(0)} KB`;
    }

    return `${(kilobytes / BYTES_PER_KILOBYTE).toFixed(1)} MB`;
}
