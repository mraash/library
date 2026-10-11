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
                        <Trans>This link has expired</Trans>
                    </AuthHeading>
                    {email === null ? null : (
                        <>
                            <AuthText muted>
                                <Trans>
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
                                <Trans>Send new link</Trans>
                            </Button>
                        </>
                    )}
                    <Link to="/login" className={linkStyles.link}>
                        <Trans>Back to log in</Trans>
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
                    <Trans>Email confirmed</Trans>
                </AuthHeading>
                <AuthText muted>
                    {confirmed ? (
                        <Trans>Your account is ready.</Trans>
                    ) : (
                        <Trans>This address was already confirmed.</Trans>
                    )}
                </AuthText>
                <Button
                    fullWidth
                    onClick={() => {
                        void navigate({ to: confirmed ? '/' : '/login' });
                    }}
                >
                    {confirmed ? (
                        <Trans>Continue to catalog</Trans>
                    ) : (
                        <Trans>Continue to log in</Trans>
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
