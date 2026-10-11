import { Trans } from '@lingui/react/macro';
import { useLocation } from '@tanstack/react-router';
import type { ReactElement } from 'react';

import { resendEmailConfirmation } from '../auth.api';
import styles from '../components/AuthScreen.module.css';
import { CheckEmailScreen } from '../components/CheckEmailScreen';

/** Screen a-03. */
export function SignUpCheckEmailPage(): ReactElement {
    const state = useLocation({ select: (location) => location.state });
    const email = state.email ?? '';

    return (
        <CheckEmailScreen
            initialCooldownSeconds={state.retryAfterSeconds ?? 0}
            description={
                <Trans id="auth.signUpCheckEmail.text">
                    We sent a confirmation link to
                    <br />
                    <b className={styles.strong}>{email}</b>
                </Trans>
            }
            onResend={async () =>
                (await resendEmailConfirmation(email)).retryAfterSeconds
            }
        />
    );
}
