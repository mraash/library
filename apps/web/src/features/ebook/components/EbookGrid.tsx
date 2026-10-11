import type { Ebook } from '@coorpus/rest-contract';
import { useLingui } from '@lingui/react/macro';
import { Link } from '@tanstack/react-router';
import type { ReactElement, ReactNode } from 'react';

import { classNames } from '../../../lib/class-names';
import choiceStyles from '../../../ui/Choice.module.css';
import { EbookCover } from './EbookCover';
import styles from './EbookGrid.module.css';

interface EbookGridProps {
    readonly ebooks: readonly Ebook[];
    /** In select mode a card toggles its selection instead of opening. */
    readonly selecting: boolean;
    readonly selected: ReadonlySet<string>;
    readonly onToggleSelected: (id: string) => void;
}

export function EbookGrid({
    ebooks,
    selecting,
    selected,
    onToggleSelected,
}: EbookGridProps): ReactElement {
    return (
        <ul className={styles.grid}>
            {ebooks.map((ebook) => (
                <li key={ebook.id}>
                    {selecting ? (
                        <SelectableCard
                            ebook={ebook}
                            selected={selected.has(ebook.id)}
                            onToggle={() => {
                                onToggleSelected(ebook.id);
                            }}
                        />
                    ) : (
                        <Link
                            to="/ebooks/$ebookId"
                            params={{ ebookId: ebook.id }}
                            className={styles.card}
                        >
                            <CardBody ebook={ebook} />
                        </Link>
                    )}
                </li>
            ))}
        </ul>
    );
}

interface SelectableCardProps {
    readonly ebook: Ebook;
    readonly selected: boolean;
    readonly onToggle: () => void;
}

function SelectableCard({
    ebook,
    selected,
    onToggle,
}: SelectableCardProps): ReactElement {
    const { t } = useLingui();
    const title = ebook.title;

    return (
        <label className={classNames(styles.card, selected && styles.selected)}>
            <CardBody ebook={ebook}>
                <input
                    type="checkbox"
                    aria-label={t({
                        id: 'selection.selectEbook',
                        message: `Select ${title}`,
                    })}
                    className={classNames(
                        choiceStyles.checkbox,
                        styles.checkbox,
                    )}
                    checked={selected}
                    onChange={onToggle}
                />
            </CardBody>
        </label>
    );
}

interface CardBodyProps {
    readonly ebook: Ebook;
    /** Drawn over the cover, such as the select-mode checkbox. */
    readonly children?: ReactNode;
}

function CardBody({ ebook, children }: CardBodyProps): ReactElement {
    return (
        <>
            <span className={styles.coverFrame}>
                <EbookCover
                    ebook={ebook}
                    size="card"
                    className={styles.cover}
                />
                {children}
            </span>
            <span className={styles.title}>{ebook.title}</span>
        </>
    );
}
