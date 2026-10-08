import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import type { ReactElement, ReactNode } from 'react';

import { PageHeader, PageTitle } from '../../layout/PageHeader';
import { Button } from '../../ui/Button';
import { GoogleMark } from '../../ui/GoogleMark';
import { Icon } from '../../ui/Icon';
import { fetchCurrentUser } from '../auth/auth.api';
import { sessionStore } from '../auth/session.store';
import styles from './AccountPage.module.css';

const CONFIRMED_ICON_SIZE = 14;

/**
 * The signed-in user. Only the email and logging out have something behind
 * them; adding emails, linking Google and changing the password are drawn as
 * designed, but inert.
 */
export function AccountPage(): ReactElement {
    const navigate = useNavigate();
    const queryClient = useQueryClient();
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
                <PageTitle>User</PageTitle>
            </PageHeader>
            <main className={styles.content}>
                <Section title="Emails">
                    {isPending ? (
                        <p className={styles.notice}>Loading…</p>
                    ) : null}
                    {error === null ? null : (
                        <p role="alert" className={styles.error}>
                            {error.message}
                        </p>
                    )}
                    {data === undefined ? null : (
                        <div className={styles.card}>
                            <span className={styles.email}>{data.email}</span>
                            <span className={styles.primary}>Primary</span>
                            <span className={styles.spacer} />
                            <span className={styles.confirmed}>
                                <Icon name="check" size={CONFIRMED_ICON_SIZE} />
                                Confirmed
                            </span>
                            <Button
                                variant="ghost"
                                size="small"
                                iconOnly
                                leadingIcon="more_horiz"
                                aria-label="Email actions"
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
                        Add email
                    </Button>
                </Section>
                <Section title="Google account">
                    <div className={styles.card}>
                        <GoogleMark />
                        <span className={styles.muted}>Google</span>
                        <span className={styles.spacer} />
                        <Button variant="secondary" unavailable>
                            Connect Google
                        </Button>
                    </div>
                </Section>
                <Section title="Password">
                    <Button variant="secondary" leadingIcon="key" unavailable>
                        Change password
                    </Button>
                </Section>
                <Section title="Session">
                    <Button
                        variant="secondary"
                        leadingIcon="logout"
                        onClick={() => {
                            void logOut();
                        }}
                    >
                        Log out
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
