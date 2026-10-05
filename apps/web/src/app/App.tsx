import { RouterProvider } from '@tanstack/react-router';
import type { ReactElement } from 'react';

import { useSession } from '../features/auth/session.store';
import { router } from './router';

export function App(): ReactElement | null {
    const { status } = useSession();

    // Routes decide where to send someone by whether there is a session, so
    // nothing is rendered until the stored refresh token has been exchanged.
    if (status === 'restoring') {
        return null;
    }

    return <RouterProvider router={router} />;
}
