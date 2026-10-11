import { i18n } from '@lingui/core';
import { I18nProvider } from '@lingui/react';
import {
    Fragment,
    type ReactElement,
    type ReactNode,
    useCallback,
    useMemo,
    useState,
} from 'react';

import { activateLocale } from '../../lib/i18n';
import type { Locale } from '../../lib/locale';
import { type Settings, SettingsContext } from './settings.context';
import { readStoredTheme, storeLocale, storeTheme } from './settings.storage';
import { applyTheme, type Theme } from './theme';

interface SettingsProviderProps {
    /** Already activated before the first render, so nothing shows untranslated. */
    readonly initialLocale: Locale;
    readonly children: ReactNode;
}

export function SettingsProvider({
    initialLocale,
    children,
}: SettingsProviderProps): ReactElement {
    const [theme, setThemeState] = useState<Theme>(readStoredTheme);
    const [locale, setLocaleState] = useState<Locale>(initialLocale);

    const setTheme = useCallback((next: Theme): void => {
        applyTheme(next);
        storeTheme(next);
        setThemeState(next);
    }, []);

    const setLocale = useCallback(async (next: Locale): Promise<void> => {
        await activateLocale(next);
        storeLocale(next);
        setLocaleState(next);
    }, []);

    const settings = useMemo<Settings>(
        () => ({ theme, locale, setTheme, setLocale }),
        [theme, locale, setTheme, setLocale],
    );

    return (
        <SettingsContext value={settings}>
            <I18nProvider i18n={i18n}>
                {/*
                 * Remounting on a language change re-renders every text,
                 * including those resolved outside components; server state
                 * lives above this and survives it.
                 */}
                <Fragment key={locale}>{children}</Fragment>
            </I18nProvider>
        </SettingsContext>
    );
}
