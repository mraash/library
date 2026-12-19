import { Trans } from '@lingui/react/macro';
import { Link } from '@tanstack/react-router';
import type { ReactElement } from 'react';

import { Button, ButtonContent } from '../../../ui/Button';
import { buttonClassName } from '../../../ui/button-look';
import { Icon } from '../../../ui/Icon';
import { EBOOK_FORMATS } from '../catalog';
import styles from './CatalogEmptyState.module.css';

const MARK_ICON_SIZE = 28;

interface CatalogEmptyStateProps {
    readonly onAdd: () => void;
}

/** Shown in place of the catalog while it has no e-books at all. */
export function CatalogEmptyState({
    onAdd,
}: CatalogEmptyStateProps): ReactElement {
    return (
        <main className={styles.state}>
            <div className={styles.column}>
                <span className={styles.mark}>
                    <Icon name="auto_stories" size={MARK_ICON_SIZE} />
                </span>
                <h2 className={styles.heading}>
                    <Trans id="catalog.empty.title">
                        Your library is empty
                    </Trans>
                </h2>
                <p className={styles.text}>
                    <Trans id="catalog.empty.text">
                        Add books by uploading files.
                    </Trans>
                </p>
                <div className={styles.actions}>
                    <Button leadingIcon="upload" onClick={onAdd}>
                        <Trans id="catalog.addEbooks">Add books</Trans>
                    </Button>
                    <Link
                        to="/new-book"
                        className={buttonClassName({ variant: 'secondary' })}
                    >
                        <ButtonContent>
                            <Trans id="catalog.createEmptyEbook">
                                Create empty book
                            </Trans>
                        </ButtonContent>
                    </Link>
                </div>
                <span className={styles.formats}>
                    {EBOOK_FORMATS.join(' · ')}
                </span>
            </div>
        </main>
    );
}
