import { Trans } from '@lingui/react/macro';
import { useLocation } from '@tanstack/react-router';
import type { ReactElement } from 'react';

import { requestPasswordReset } from '../auth.api';
import styles from '../components/AuthScreen.module.css';
import { CheckEmailScreen } from '../components/CheckEmailScreen';

/** Screen a-07. */
export function ResetPasswordCheckEmailPage(): ReactElement {
    const state = useLocation({ select: (location) => location.state });
    const email = state.email ?? '';

    return (
        <CheckEmailScreen
            initialCooldownSeconds={state.retryAfterSeconds ?? 0}
            description={
                <>
                    <Trans id="auth.resetPassword.linkSent">
                        Reset link sent to{' '}
                        <b className={styles.strong}>{email}</b>
                    </Trans>
                </>
            }
            onResend={async () =>
                (await requestPasswordReset(email)).retryAfterSeconds
            }
        />
    );
}
