import type { Ebook, MetadataField } from '@coorpus/rest-contract';
import type { ReactElement, ReactNode } from 'react';

import { defaultFieldName } from '../../metadata/field-names';
import {
    ebookFieldValue,
    formatFieldValue,
    isFieldShownOn,
} from '../../metadata/field-values';
import { useMetadataFields } from '../../metadata/metadata.queries';
import {
    type OrganizationField,
    useOrganizationFields,
} from '../../organization/organization-fields';
import { EbookCover } from './EbookCover';
import styles from './EbookDetails.module.css';
import layoutStyles from './EbookLayout.module.css';

/**
 * The default fields listed between the category and status and the series,
 * in order. The title and authors head the page, the series reads as one
 * property, the custom fields follow it, the description follows the list.
 */
const LEADING_PROPERTIES: readonly string[] = [
    'tags',
    'language',
    'publisher',
    'year',
    'isbn',
];

/** An e-book as read: the cover and the file's name, then its metadata. */
export function EbookDetails({
    ebook,
}: {
    readonly ebook: Ebook;
}): ReactElement {
    const fields = useMetadataFields().data ?? [];
    const organizationFields = useOrganizationFields();
    const leading = LEADING_PROPERTIES.flatMap((key) =>
        fields.filter((field) => field.key === key),
    );
    const custom = fields.filter(
        (field) => field.isCustom && isFieldShownOn(field, ebook),
    );

    return (
        <div className={layoutStyles.body}>
            <div className={layoutStyles.side}>
                <EbookCover ebook={ebook} size="large" />
                {ebook.filename === null ? null : (
                    <span className={styles.fileName}>{ebook.filename}</span>
                )}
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
                <dl className={styles.properties}>
                    {organizationFields.map((field) => (
                        <OrganizationProperty
                            key={field.key}
                            ebook={ebook}
                            field={field}
                        />
                    ))}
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
                    {custom.map((field) => (
                        <FieldProperty
                            key={field.key}
                            ebook={ebook}
                            field={field}
                        />
                    ))}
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

/** The category, as its path, or the status. */
function OrganizationProperty({
    ebook,
    field,
}: {
    readonly ebook: Ebook;
    readonly field: OrganizationField;
}): ReactElement {
    const id = field.key === 'category' ? ebook.categoryId : ebook.statusId;

    return (
        <Property name={field.name}>
            {id === null ? (
                <span className={styles.missing}>—</span>
            ) : (
                <span className={styles.value}>
                    {field.optionLabels.get(id)}
                </span>
            )}
        </Property>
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
