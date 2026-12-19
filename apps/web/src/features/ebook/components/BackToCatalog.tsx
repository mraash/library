import { Trans, useLingui } from '@lingui/react/macro';
import { Link } from '@tanstack/react-router';
import type { ReactElement } from 'react';

import { headerIconLinkClassName } from '../../../layout/page-header-classes';
import { classNames } from '../../../lib/class-names';
import { useBackLinkClick } from '../../../lib/use-history-back';
import { ButtonContent } from '../../../ui/Button';
import { buttonClassName } from '../../../ui/button-look';
import responsiveStyles from '../../../ui/Responsive.module.css';
import styles from './BackToCatalog.module.css';

/**
 * Desktop: a labelled link back; phone: an arrow before the e-book title.
 * Book pages are reached from the catalog, so going back in history returns
 * there; without a page to go back to, the catalog replaces the book page.
 */
export function BackToCatalog(): ReactElement {
    const { t } = useLingui();
    const backLinkClick = useBackLinkClick();

    return (
        <>
            <Link
                to="/"
                replace
                onClick={backLinkClick}
                className={classNames(
                    buttonClassName({
                        variant: 'ghost',
                        leadingIcon: 'arrow_back',
                    }),
                    styles.backLink,
                    responsiveStyles.desktopOnly,
                )}
            >
                <ButtonContent leadingIcon="arrow_back">
                    <Trans id="nav.catalog">Library</Trans>
                </ButtonContent>
            </Link>
            <Link
                to="/"
                replace
                onClick={backLinkClick}
                aria-label={t({
                    id: 'ebook.backToCatalog',
                    message: 'Back to library',
                })}
                title={t({
                    id: 'ebook.backToCatalog',
                    message: 'Back to library',
                })}
                className={classNames(
                    buttonClassName({
                        variant: 'ghost',
                        iconOnly: true,
                        leadingIcon: 'arrow_back',
                    }),
                    headerIconLinkClassName,
                    responsiveStyles.mobileOnly,
                )}
            >
                <ButtonContent leadingIcon="arrow_back" />
            </Link>
        </>
    );
}
