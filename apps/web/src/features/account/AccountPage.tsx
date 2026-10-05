import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import type { ReactElement } from 'react';

import { Button } from '../../ui/Button';
import { fetchCurrentUser } from '../auth/auth.api';
import {
    AuthHeading,
    AuthPanel,
    AuthScreen,
    AuthText,
} from '../auth/components/AuthScreen';
import { sessionStore } from '../auth/session.store';

/**
 * Stands in for the application until the catalog exists: it shows who is
 * signed in and lets them sign out, and nothing else.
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
        <AuthScreen>
            <AuthPanel centered>
                <AuthHeading>Signed in</AuthHeading>
                <AuthText muted>
                    {describe(isPending, error, data?.email)}
                </AuthText>
                <Button
                    variant="secondary"
                    onClick={() => {
                        void logOut();
                    }}
                >
                    Log out
                </Button>
            </AuthPanel>
        </AuthScreen>
    );
}

function describe(
    isPending: boolean,
    error: Error | null,
    email: string | undefined,
): string {
    if (isPending) {
        return 'Loading…';
    }

    if (error !== null) {
        return error.message;
    }

    return email ?? '';
}
