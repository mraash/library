import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactElement, ReactNode } from 'react';

import { NotificationHost } from '../features/notifications/NotificationHost';
import { SettingsProvider } from '../features/settings/SettingsProvider';
import type { Locale } from '../lib/locale';

const queryClient = new QueryClient();

interface ProvidersProps {
    readonly initialLocale: Locale;
    readonly children: ReactNode;
}

export function Providers({
    initialLocale,
    children,
}: ProvidersProps): ReactElement {
    return (
        <QueryClientProvider client={queryClient}>
            <SettingsProvider initialLocale={initialLocale}>
                {children}
                <NotificationHost />
            </SettingsProvider>
        </QueryClientProvider>
    );
}
