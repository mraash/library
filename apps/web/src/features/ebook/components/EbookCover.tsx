import type { Ebook } from '@coorpus/rest-contract';
import { Trans } from '@lingui/react/macro';
import type { CSSProperties, ReactElement } from 'react';

import { classNames } from '../../../lib/class-names';
import { Icon } from '../../../ui/Icon';
import styles from './EbookCover.module.css';

export type EbookCoverSize = 'mini' | 'thumbnail' | 'card' | 'large';

/** Sizes too small to carry any text. */
const TEXTLESS_SIZES: readonly EbookCoverSize[] = ['mini', 'thumbnail'];

/** The hues of the design's generated covers. */
const COVER_HUES: readonly number[] = [
    12, 32, 55, 70, 85, 150, 195, 212, 232, 262, 292, 305, 350,
];

const HASH_MULTIPLIER = 31;
const NO_FILE_ICON_SIZE = 20;

interface EbookCoverProps {
    readonly ebook: Pick<Ebook, 'id' | 'title' | 'format'>;
    readonly size: EbookCoverSize;
    readonly className?: string | undefined;
}

/**
 * E-books carry no cover image yet, so one is generated: the title on a
 * colour that stays the same for the e-book. An e-book without a file shows
 * an empty frame instead.
 */
export function EbookCover({
    ebook,
    size,
    className,
}: EbookCoverProps): ReactElement {
    if (ebook.format === null) {
        return (
            <span
                aria-hidden="true"
                className={classNames(
                    styles.cover,
                    styles.noFile,
                    styles[size],
                    className,
                )}
            >
                {TEXTLESS_SIZES.includes(size) ? null : (
                    <>
                        <Icon name="draft" size={NO_FILE_ICON_SIZE} />
                        <span className={styles.noFileLabel}>
                            <Trans id="ebook.noFile">No file</Trans>
                        </span>
                    </>
                )}
            </span>
        );
    }

    const style = {
        '--cover-hue': String(coverHue(ebook.id)),
    } as CSSProperties;

    return (
        <span
            aria-hidden="true"
            className={classNames(styles.cover, styles[size], className)}
            style={style}
        >
            {TEXTLESS_SIZES.includes(size) ? null : (
                <span className={styles.title}>{ebook.title}</span>
            )}
        </span>
    );
}

function coverHue(id: string): number {
    let hash = 0;

    for (const character of id) {
        hash = (hash * HASH_MULTIPLIER + (character.codePointAt(0) ?? 0)) >>> 0;
    }

    return COVER_HUES[hash % COVER_HUES.length] ?? 0;
}
