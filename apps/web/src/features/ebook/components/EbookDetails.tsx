import type { Ebook } from '@coorpus/rest-contract';
import { type ReactElement, type ReactNode, useId } from 'react';

import { classNames } from '../../../lib/class-names';
import fieldStyles from '../../../ui/Field.module.css';
import { Select } from '../../../ui/Select';
import { formatFileSize } from '../file-size';
import { EbookCover } from './EbookCover';
import styles from './EbookDetails.module.css';
import layoutStyles from './EbookLayout.module.css';

/** The design's properties that have no data behind them yet. */
const UNAVAILABLE_PROPERTIES: readonly string[] = [
    'Language',
    'Publisher',
    'Year',
    'Series',
    'Tags',
    'Course',
];

/** An e-book as read: the cover, then its metadata. */
export function EbookDetails({
    ebook,
}: {
    readonly ebook: Ebook;
}): ReactElement {
    return (
        <div className={layoutStyles.body}>
            <div className={layoutStyles.side}>
                <EbookCover ebook={ebook} size="large" />
            </div>
            <div className={layoutStyles.main}>
                <div className={styles.heading}>
                    <h1 className={styles.title}>{ebook.title}</h1>
                </div>
                <div className={styles.pair}>
                    <UnavailableSelect label="Category" />
                    <UnavailableSelect label="Status" />
                </div>
                <dl className={styles.properties}>
                    {UNAVAILABLE_PROPERTIES.map((name) => (
                        <Property key={name} name={name}>
                            <span className={styles.missing}>—</span>
                        </Property>
                    ))}
                    <Property name="File">
                        {ebook.originalFilename === null ? (
                            <span className={styles.missing}>—</span>
                        ) : (
                            <span className={styles.fileName}>
                                {ebook.originalFilename}
                            </span>
                        )}
                        {ebook.fileSizeBytes === null ? null : (
                            <span className={styles.fileSize}>
                                {formatFileSize(ebook.fileSizeBytes)}
                            </span>
                        )}
                    </Property>
                </dl>
            </div>
        </div>
    );
}

function Property({
    name,
    children,
}: {
    readonly name: string;
    readonly children: ReactNode;
}): ReactElement {
    return (
        <>
            <dt className={styles.propertyName}>{name}</dt>
            <dd className={styles.propertyValue}>{children}</dd>
        </>
    );
}

/** A field the e-book cannot be organised by yet, as a designed dropdown. */
export function UnavailableSelect({
    label,
    className,
}: {
    readonly label: string;
    readonly className?: string | undefined;
}): ReactElement {
    const id = useId();

    return (
        <div className={classNames(fieldStyles.field, className)}>
            <label className={fieldStyles.label} htmlFor={id}>
                {label}
            </label>
            <Select id={id} unavailable defaultValue="">
                <option value="">Choose</option>
            </Select>
        </div>
    );
}
