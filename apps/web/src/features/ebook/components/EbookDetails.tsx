import type { Ebook, MetadataField } from '@coorpus/rest-contract';
import { useLingui } from '@lingui/react/macro';
import type { ReactElement, ReactNode } from 'react';

import { defaultFieldName } from '../../metadata/field-names';
import {
    ebookFieldValue,
    formatFieldValue,
    isFieldShownOn,
} from '../../metadata/field-values';
import { useMetadataFields } from '../../metadata/metadata.queries';
import { formatFileSize } from '../file-size';
import { EbookCover } from './EbookCover';
import styles from './EbookDetails.module.css';
import layoutStyles from './EbookLayout.module.css';
import { EbookOrganizationSelects } from './EbookOrganizationSelects';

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
    const { t } = useLingui();
    const fields = useMetadataFields().data ?? [];
    const leading = fields.filter((field) =>
        LEADING_PROPERTIES.includes(field.key),
    );
    const trailing = fields.filter(
        (field) =>
            (field.isCustom && isFieldShownOn(field, ebook)) ||
            TRAILING_PROPERTIES.includes(field.key),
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
                <EbookOrganizationSelects
                    ebook={ebook}
                    className={styles.pair}
                />
                <dl className={styles.properties}>
                    {leading.map((field) => (
                        <FieldProperty
                            key={field.key}
                            ebook={ebook}
                            field={field}
                        />
                    ))}
                    <Property name={defaultFieldName('series')}>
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
                    <Property name={t({ id: 'ebook.file', message: 'File' })}>
                        {ebook.filename === null ? (
                            <span className={styles.missing}>—</span>
                        ) : (
                            <span className={styles.fileName}>
                                {ebook.filename}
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
                        <h2 className={styles.descriptionTitle}>
                            {defaultFieldName('description')}
                        </h2>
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
