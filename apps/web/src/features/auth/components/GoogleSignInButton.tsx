import { Trans } from '@lingui/react/macro';
import type { ReactElement } from 'react';

import { classNames } from '../../../lib/class-names';
import { buttonClassName } from '../../../ui/button-look';
import { GoogleMark } from '../../../ui/GoogleMark';
import { GOOGLE_SIGN_IN_URL } from '../auth.api';
import styles from './GoogleSignInButton.module.css';

/**
 * A plain link, not a button: Google sign-in is a full page navigation to the
 * API, which redirects on to Google's consent screen.
 */
export function GoogleSignInButton(): ReactElement {
    return (
        <a
            href={GOOGLE_SIGN_IN_URL}
            className={classNames(
                buttonClassName({ variant: 'secondary', fullWidth: true }),
                styles.button,
            )}
        >
            <GoogleMark />
            <Trans id="auth.continueWithGoogle">Continue with Google</Trans>
        </a>
    );
}
