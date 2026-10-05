import type { ReactElement } from 'react';

import { AuthPanel, AuthScreen, AuthText } from '../components/AuthScreen';

/**
 * Nothing to decide here: the route's loader turns the tokens in the URL
 * fragment into a session and sends the browser on.
 */
export function GoogleSignInPage(): ReactElement {
    return (
        <AuthScreen>
            <AuthPanel centered>
                <AuthText muted>Signing in…</AuthText>
            </AuthPanel>
        </AuthScreen>
    );
}
