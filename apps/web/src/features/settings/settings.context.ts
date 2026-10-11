import { createContext, useContext } from 'react';

import type { Locale } from '../../lib/locale';
import type { Theme } from './theme';

export interface Settings {
    readonly theme: Theme;
    readonly locale: Locale;
    readonly setTheme: (theme: Theme) => void;
    readonly setLocale: (locale: Locale) => Promise<void>;
}

export const SettingsContext = createContext<Settings | null>(null);

export function useSettings(): Settings {
    const settings = useContext(SettingsContext);

    if (settings === null) {
        throw new Error('useSettings must be used inside SettingsProvider');
    }

    return settings;
}
