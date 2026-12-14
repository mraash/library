import { Trans, useLingui } from '@lingui/react/macro';
import { Link } from '@tanstack/react-router';
import type { ReactElement } from 'react';

import { headerIconLinkClassName } from '../../../layout/page-header-classes';
import { classNames } from '../../../lib/class-names';
import { ButtonContent } from '../../../ui/Button';
import { buttonClassName } from '../../../ui/button-look';
import responsiveStyles from '../../../ui/Responsive.module.css';
import styles from './BackToCatalog.module.css';

/** Desktop: a labelled link back; phone: an arrow before the e-book title. */
export function BackToCatalog(): ReactElement {
    const { t } = useLingui();

    return (
        <>
            <Link
                to="/"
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
                    <Trans id="nav.catalog">Catalog</Trans>
                </ButtonContent>
            </Link>
            <Link
                to="/"
                aria-label={t({
                    id: 'ebook.backToCatalog',
                    message: 'Back to catalog',
                })}
                title={t({
                    id: 'ebook.backToCatalog',
                    message: 'Back to catalog',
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
