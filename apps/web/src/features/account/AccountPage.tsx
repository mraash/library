import { Trans, useLingui } from '@lingui/react/macro';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { type ReactElement, type ReactNode, useState } from 'react';

import { PageHeader, PageTitle } from '../../layout/PageHeader';
import { Button } from '../../ui/Button';
import { GoogleMark } from '../../ui/GoogleMark';
import { Icon } from '../../ui/Icon';
import { fetchCurrentUser } from '../auth/auth.api';
import { sessionStore } from '../auth/session.store';
import styles from './AccountPage.module.css';
import { ChangePasswordDialog } from './ChangePasswordDialog';

const CONFIRMED_ICON_SIZE = 14;

/**
 * The signed-in user. Adding emails and linking Google are drawn as designed,
 * but inert.
 */
export function AccountPage(): ReactElement {
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const { t } = useLingui();
    const [changingPassword, setChangingPassword] = useState(false);
    const { data, error, isPending } = useQuery({
        queryKey: ['current-user'],
        queryFn: () =>
            sessionStore.authorizedRequest((accessToken) =>
                fetchCurrentUser(accessToken),
            ),
    });

    const logOut = async (): Promise<void> => {
        await sessionStore.logOut();
        queryClient.clear();
        await navigate({ to: '/login' });
    };

    return (
        <>
            <PageHeader withMenu>
                <PageTitle>
                    <Trans id="nav.user">User</Trans>
                </PageTitle>
            </PageHeader>
            <main className={styles.content}>
                <Section title={t({ id: 'account.emails', message: 'Emails' })}>
                    {isPending ? (
                        <p className={styles.notice}>
                            <Trans id="common.loading">Loading…</Trans>
                        </p>
                    ) : null}
                    {error === null ? null : (
                        <p role="alert" className={styles.error}>
                            {error.message}
                        </p>
                    )}
                    {data === undefined ? null : (
                        <div className={styles.card}>
                            <span className={styles.email}>{data.email}</span>
                            <span className={styles.primary}>
                                <Trans id="account.primaryEmail">Primary</Trans>
                            </span>
                            <span className={styles.spacer} />
                            <span className={styles.confirmed}>
                                <Icon name="check" size={CONFIRMED_ICON_SIZE} />
                                <Trans id="account.emailConfirmed">
                                    Confirmed
                                </Trans>
                            </span>
                            <Button
                                variant="ghost"
                                size="small"
                                iconOnly
                                leadingIcon="more_horiz"
                                aria-label={t({
                                    id: 'account.emailActions',
                                    message: 'Email actions',
                                })}
                                unavailable
                            />
                        </div>
                    )}
                    <Button
                        variant="ghost"
                        leadingIcon="add"
                        className={styles.ghostStart}
                        unavailable
                    >
                        <Trans id="account.addEmail">Add email</Trans>
                    </Button>
                </Section>
                <Section
                    title={t({
                        id: 'account.googleAccount',
                        message: 'Google account',
                    })}
                >
                    <div className={styles.card}>
                        <GoogleMark />
                        <span className={styles.muted}>Google</span>
                        <span className={styles.spacer} />
                        <Button variant="secondary" unavailable>
                            <Trans id="account.connectGoogle">
                                Connect Google
                            </Trans>
                        </Button>
                    </div>
                </Section>
                <Section
                    title={t({ id: 'common.password', message: 'Password' })}
                >
                    <Button
                        variant="secondary"
                        leadingIcon="key"
                        onClick={() => {
                            setChangingPassword(true);
                        }}
                    >
                        <Trans id="account.changePassword">
                            Change password
                        </Trans>
                    </Button>
                    <ChangePasswordDialog
                        open={changingPassword}
                        onClose={() => {
                            setChangingPassword(false);
                        }}
                    />
                </Section>
                <Section
                    title={t({ id: 'account.session', message: 'Session' })}
                >
                    <Button
                        variant="secondary"
                        leadingIcon="logout"
                        onClick={() => {
                            void logOut();
                        }}
                    >
                        <Trans id="account.logOut">Log out</Trans>
                    </Button>
                </Section>
            </main>
        </>
    );
}

function Section({
    title,
    children,
}: {
    readonly title: string;
    readonly children: ReactNode;
}): ReactElement {
    return (
        <section className={styles.section}>
            <h2 className={styles.sectionTitle}>{title}</h2>
            {children}
        </section>
    );
}
