import type { Ebook } from '@coorpus/rest-contract';
import { Trans } from '@lingui/react/macro';
import {
    type CSSProperties,
    type ReactElement,
    useCallback,
    useRef,
} from 'react';

import { classNames } from '../../../lib/class-names';
import { useHasBeenVisible } from '../../../lib/use-has-been-visible';
import { Icon } from '../../../ui/Icon';
import { useEbookCover } from '../use-ebook-cover';
import styles from './EbookCover.module.css';

export type EbookCoverSize = 'mini' | 'thumbnail' | 'card' | 'large';

/** Sizes too small to carry any text. */
const TEXTLESS_SIZES: readonly EbookCoverSize[] = ['mini', 'thumbnail'];

/**
 * Sizes that show the whole cover image in its own proportions. The others
 * crop it to the 2:3 frame, so that covers in a list line up.
 */
const UNCROPPED_SIZES: readonly EbookCoverSize[] = ['large'];

/** The hues of the design's generated covers. */
const COVER_HUES: readonly number[] = [
    12, 32, 55, 70, 85, 150, 195, 212, 232, 262, 292, 305, 350,
];

const HASH_MULTIPLIER = 31;
const NO_FILE_ICON_SIZE = 20;

interface EbookCoverProps {
    readonly ebook: Pick<Ebook, 'id' | 'title' | 'format' | 'hasCover'>;
    readonly size: EbookCoverSize;
    /** Shown instead of the e-book's cover: a new one, not saved yet. */
    readonly preview?: Blob | undefined;
    readonly className?: string | undefined;
}

/**
 * The e-book's cover image: read from its file, or for an empty e-book the
 * one the user gave it. Until it has loaded, and for a file without one, a
 * cover is generated: the title on a colour that stays the same for the
 * e-book. An empty e-book without a cover image shows an empty frame.
 */
export function EbookCover(props: EbookCoverProps): ReactElement {
    return props.ebook.format === null &&
        !props.ebook.hasCover &&
        props.preview === undefined ? (
        <NoFileCover {...props} />
    ) : (
        <ImageCover {...props} />
    );
}

function NoFileCover({ size, className }: EbookCoverProps): ReactElement {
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

/** The cover image is loaded only once the cover comes near the viewport. */
function ImageCover({
    ebook,
    size,
    preview,
    className,
}: EbookCoverProps): ReactElement {
    const frame = useRef<HTMLSpanElement>(null);
    const visible = useHasBeenVisible(frame);
    const saved = useEbookCover(
        ebook.id,
        preview === undefined && ebook.hasCover && visible,
    );
    const image = preview ?? saved;

    const style = {
        '--cover-hue': String(coverHue(ebook.id)),
    } as CSSProperties;

    const uncropped = image !== null && UNCROPPED_SIZES.includes(size);
    let content: ReactElement | null = null;

    if (image !== null) {
        content = <CoverImage image={image} />;
    } else if (!TEXTLESS_SIZES.includes(size)) {
        content = <span className={styles.title}>{ebook.title}</span>;
    }

    return (
        <span
            ref={frame}
            aria-hidden="true"
            className={classNames(
                styles.cover,
                styles[size],
                uncropped && styles.uncropped,
                className,
            )}
            style={style}
        >
            {content}
        </span>
    );
}

interface CoverImageProps {
    readonly image: Blob;
}

/**
 * The object URL is made when the element is attached and revoked when it
 * is detached, so no URL outlives the image that shows it.
 */
function CoverImage({ image }: CoverImageProps): ReactElement {
    const attach = useCallback(
        (element: HTMLImageElement | null) => {
            if (element === null) {
                return undefined;
            }

            const url = URL.createObjectURL(image);

            element.src = url;

            return () => {
                URL.revokeObjectURL(url);
            };
        },
        [image],
    );

    return <img ref={attach} className={styles.image} alt="" />;
}

function coverHue(id: string): number {
    let hash = 0;

    for (const character of id) {
        hash = (hash * HASH_MULTIPLIER + (character.codePointAt(0) ?? 0)) >>> 0;
    }

    return COVER_HUES[hash % COVER_HUES.length] ?? 0;
}
