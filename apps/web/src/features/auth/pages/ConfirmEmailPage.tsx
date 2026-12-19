import { Trans } from '@lingui/react/macro';
import { getRouteApi, Link, useNavigate } from '@tanstack/react-router';
import type { ReactElement } from 'react';

import { Button } from '../../../ui/Button';
import { Icon } from '../../../ui/Icon';
import linkStyles from '../../../ui/TextLink.module.css';
import { resendEmailConfirmation } from '../auth.api';
import {
    AuthHeading,
    AuthPanel,
    AuthScreen,
    AuthText,
} from '../components/AuthScreen';
import styles from '../components/AuthScreen.module.css';

const route = getRouteApi('/confirm-email');

/** Screens a-04 and a-05. */
export function ConfirmEmailPage(): ReactElement {
    const result = route.useLoaderData();
    const navigate = useNavigate();

    if (result.status === 'expired') {
        const { email } = result;

        return (
            <AuthScreen>
                <AuthPanel centered>
                    <AuthHeading>
                        <Trans id="auth.confirmEmail.expired">
                            This link has expired
                        </Trans>
                    </AuthHeading>
                    {email === null ? null : (
                        <>
                            <AuthText muted>
                                <Trans id="auth.confirmEmail.requestNew">
                                    Request a new confirmation link for{' '}
                                    <b className={styles.strong}>{email}</b>.
                                </Trans>
                            </AuthText>
                            <Button
                                fullWidth
                                onClick={() => {
                                    void sendNewLink(email, navigate);
                                }}
                            >
                                <Trans id="auth.sendNewLink">
                                    Send new link
                                </Trans>
                            </Button>
                        </>
                    )}
                    <Link to="/login" className={linkStyles.link}>
                        <Trans id="auth.backToLogIn">Back to log in</Trans>
                    </Link>
                </AuthPanel>
            </AuthScreen>
        );
    }

    const confirmed = result.status === 'confirmed';

    return (
        <AuthScreen>
            <AuthPanel centered>
                <span className={styles.confirmedMark}>
                    <Icon name="check" size={22} weight={600} />
                </span>
                <AuthHeading>
                    <Trans id="auth.confirmEmail.title">Email confirmed</Trans>
                </AuthHeading>
                <AuthText muted>
                    {confirmed ? (
                        <Trans id="auth.confirmEmail.ready">
                            Your account is ready.
                        </Trans>
                    ) : (
                        <Trans id="auth.confirmEmail.alreadyConfirmed">
                            This address was already confirmed.
                        </Trans>
                    )}
                </AuthText>
                <Button
                    fullWidth
                    onClick={() => {
                        void navigate({ to: confirmed ? '/' : '/login' });
                    }}
                >
                    {confirmed ? (
                        <Trans id="auth.confirmEmail.toCatalog">
                            Continue to library
                        </Trans>
                    ) : (
                        <Trans id="auth.confirmEmail.toLogIn">
                            Continue to log in
                        </Trans>
                    )}
                </Button>
            </AuthPanel>
        </AuthScreen>
    );
}

type Navigate = ReturnType<typeof useNavigate>;

async function sendNewLink(email: string, navigate: Navigate): Promise<void> {
    const delivery = await resendEmailConfirmation(email);

    await navigate({
        to: '/signup/check-email',
        state: (previous) => ({
            ...previous,
            email,
            retryAfterSeconds: delivery.retryAfterSeconds,
        }),
    });
}
