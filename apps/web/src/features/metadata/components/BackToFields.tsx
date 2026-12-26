import { useLingui } from '@lingui/react/macro';
import { Link } from '@tanstack/react-router';
import type { ReactElement } from 'react';

import { useBackLinkClick } from '../../../lib/use-history-back';
import { ButtonContent } from '../../../ui/Button';
import { buttonClassName } from '../../../ui/button-look';

/**
 * An arrow before the name of a field on its page. The page is reached from
 * the field list, so going back in history returns there; without a page to
 * go back to, the field list replaces it.
 */
export function BackToFields(): ReactElement {
    const { t } = useLingui();
    const backLinkClick = useBackLinkClick();
    const label = t({ id: 'fields.back', message: 'Back to fields' });

    return (
        <Link
            to="/fields"
            replace
            onClick={backLinkClick}
            aria-label={label}
            title={label}
            className={buttonClassName({
                variant: 'ghost',
                iconOnly: true,
                leadingIcon: 'arrow_back',
            })}
        >
            <ButtonContent leadingIcon="arrow_back" />
        </Link>
    );
}
