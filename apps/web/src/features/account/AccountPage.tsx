import { Trans, useLingui } from '@lingui/react/macro';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { type ReactElement, type ReactNode, useState } from 'react';

import { PageHeader, PageTitle } from '../../layout/PageHeader';
import { Button } from '../../ui/Button';
import { GoogleMark } from '../../ui/GoogleMark';
import { fetchAccount } from '../auth/auth.api';
import { sessionStore } from '../auth/session.store';
import { ACCOUNT_QUERY_KEY } from './account.queries';
import styles from './AccountPage.module.css';
import { PasswordDialog } from './PasswordDialog';

/**
 * The signed-in user. Adding emails and the email actions are drawn as
 * designed, but inert until stage 4.2.
 */
export function AccountPage(): ReactElement {
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const { t } = useLingui();
    const [passwordDialogOpen, setPasswordDialogOpen] = useState(false);
    const { data, error, isPending } = useQuery({
        queryKey: ACCOUNT_QUERY_KEY,
        queryFn: () =>
            sessionStore.authorizedRequest((accessToken) =>
                fetchAccount(accessToken),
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
                            {data.googleLinked ? (
                                <span className={styles.google}>
                                    <GoogleMark />
                                    <Trans id="account.googleLinked">
                                        Google
                                    </Trans>
                                </span>
                            ) : null}
                            {data.emailConfirmed ? null : (
                                <span className={styles.notVerified}>
                                    <Trans id="account.emailNotVerified">
                                        Not verified
                                    </Trans>
                                </span>
                            )}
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
                    title={t({ id: 'common.password', message: 'Password' })}
                >
                    {data === undefined ? null : (
                        <>
                            <Button
                                variant="secondary"
                                leadingIcon="key"
                                onClick={() => {
                                    setPasswordDialogOpen(true);
                                }}
                            >
                                {data.hasPassword ? (
                                    <Trans id="account.changePassword">
                                        Change password
                                    </Trans>
                                ) : (
                                    <Trans id="account.setPassword">
                                        Set password
                                    </Trans>
                                )}
                            </Button>
                            <PasswordDialog
                                mode={data.hasPassword ? 'change' : 'set'}
                                open={passwordDialogOpen}
                                onClose={() => {
                                    setPasswordDialogOpen(false);
                                }}
                            />
                        </>
                    )}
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
