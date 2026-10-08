import type { Ebook, MetadataField } from '@coorpus/rest-contract';
import { type ReactElement, type ReactNode, useId } from 'react';

import { classNames } from '../../../lib/class-names';
import fieldStyles from '../../../ui/Field.module.css';
import { Select } from '../../../ui/Select';
import { ebookFieldValue, formatFieldValue } from '../../metadata/field-values';
import { useMetadataFields } from '../../metadata/metadata.queries';
import { formatFileSize } from '../file-size';
import { EbookCover } from './EbookCover';
import styles from './EbookDetails.module.css';
import layoutStyles from './EbookLayout.module.css';

/**
 * The fields listed as properties, in order. The title and authors head the
 * page, the series reads as one property, the description follows the list.
 */
const LEADING_PROPERTIES: readonly string[] = [
    'language',
    'publisher',
    'year',
    'isbn',
];
const TRAILING_PROPERTIES: readonly string[] = ['tags'];

/** An e-book as read: the cover, then its metadata. */
export function EbookDetails({
    ebook,
}: {
    readonly ebook: Ebook;
}): ReactElement {
    const fields = useMetadataFields().data ?? [];
    const leading = fields.filter((field) =>
        LEADING_PROPERTIES.includes(field.key),
    );
    const trailing = fields.filter(
        (field) => field.isCustom || TRAILING_PROPERTIES.includes(field.key),
    );

    return (
        <div className={layoutStyles.body}>
            <div className={layoutStyles.side}>
                <EbookCover ebook={ebook} size="large" />
            </div>
            <div className={layoutStyles.main}>
                <div className={styles.heading}>
                    <h1 className={styles.title}>{ebook.title}</h1>
                    {ebook.authors.length === 0 ? null : (
                        <p className={styles.authors}>
                            {ebook.authors.join(', ')}
                        </p>
                    )}
                </div>
                <div className={styles.pair}>
                    <UnavailableSelect label="Category" />
                    <UnavailableSelect label="Status" />
                </div>
                <dl className={styles.properties}>
                    {leading.map((field) => (
                        <FieldProperty
                            key={field.key}
                            ebook={ebook}
                            field={field}
                        />
                    ))}
                    <Property name="Series">
                        {ebook.series === null ? (
                            <span className={styles.missing}>—</span>
                        ) : (
                            <span>
                                {ebook.series}
                                {ebook.seriesNumber === null
                                    ? ''
                                    : ` #${String(ebook.seriesNumber)}`}
                            </span>
                        )}
                    </Property>
                    {trailing.map((field) => (
                        <FieldProperty
                            key={field.key}
                            ebook={ebook}
                            field={field}
                        />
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
                {ebook.description === null ? null : (
                    <section className={styles.description}>
                        <h2 className={styles.descriptionTitle}>Description</h2>
                        {ebook.description.split('\n\n').map((paragraph) => (
                            <p key={paragraph} className={styles.paragraph}>
                                {paragraph}
                            </p>
                        ))}
                    </section>
                )}
            </div>
        </div>
    );
}

function FieldProperty({
    ebook,
    field,
}: {
    readonly ebook: Ebook;
    readonly field: MetadataField;
}): ReactElement {
    const value = ebookFieldValue(ebook, field.key);

    return (
        <Property name={field.name}>
            {value === null ? (
                <span className={styles.missing}>—</span>
            ) : typeof value === 'object' ? (
                value.map((item) => (
                    <span key={item} className={styles.chip}>
                        {item}
                    </span>
                ))
            ) : (
                <span className={styles.value}>
                    {formatFieldValue(field, value)}
                </span>
            )}
        </Property>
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
