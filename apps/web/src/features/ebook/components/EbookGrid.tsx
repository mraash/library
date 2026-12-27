import type { Ebook } from '@coorpus/rest-contract';
import type { ReactElement } from 'react';

import { classNames } from '../../../lib/class-names';
import type { SelectGesture, SelectItem } from '../../../lib/selection';
import { EbookCover } from './EbookCover';
import styles from './EbookGrid.module.css';
import { SelectableEbookLink } from './SelectableEbookLink';

interface EbookGridProps {
    readonly ebooks: readonly Ebook[];
    /** In select mode a card toggles its selection instead of opening. */
    readonly selecting: boolean;
    readonly selected: ReadonlySet<string>;
    /** Also called outside select mode, for a click with Ctrl or Shift. */
    readonly onSelect: SelectItem;
}

export function EbookGrid({
    ebooks,
    selecting,
    selected,
    onSelect,
}: EbookGridProps): ReactElement {
    const select = (id: string, gesture: SelectGesture): void => {
        onSelect(
            id,
            gesture,
            ebooks.map((ebook) => ebook.id),
        );
    };

    return (
        <ul className={styles.grid}>
            {ebooks.map((ebook) => (
                <li key={ebook.id}>
                    <SelectableEbookLink
                        ebook={ebook}
                        selecting={selecting}
                        selected={selected.has(ebook.id)}
                        onSelect={(gesture) => {
                            select(ebook.id, gesture);
                        }}
                        className={classNames(
                            styles.card,
                            selected.has(ebook.id) && styles.selected,
                        )}
                    >
                        <CardBody ebook={ebook} />
                    </SelectableEbookLink>
                </li>
            ))}
        </ul>
    );
}

interface CardBodyProps {
    readonly ebook: Ebook;
}

function CardBody({ ebook }: CardBodyProps): ReactElement {
    return (
        <>
            <span className={styles.coverFrame}>
                <EbookCover
                    ebook={ebook}
                    size="card"
                    className={styles.cover}
                />
            </span>
            <span className={styles.title}>{ebook.title}</span>
        </>
    );
}
