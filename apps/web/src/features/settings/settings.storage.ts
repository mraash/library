import {
    type Locale,
    LOCALES,
    localeSchema,
    SOURCE_LOCALE,
} from '../../lib/locale';
import { type Theme, themeSchema } from './theme';

/**
 * Both choices stay on this device (E-09). index.html reads the theme key
 * before the first paint, so renaming it means changing it there too.
 */
const THEME_STORAGE_KEY = 'coorpus.theme';
const LOCALE_STORAGE_KEY = 'coorpus.locale';

const DEFAULT_THEME: Theme = 'system';

/** Every access is guarded: storage throws in a browser that blocks site data. */
export function readStoredTheme(): Theme {
    try {
        const parsed = themeSchema.safeParse(
            localStorage.getItem(THEME_STORAGE_KEY),
        );

        return parsed.success ? parsed.data : DEFAULT_THEME;
    } catch {
        return DEFAULT_THEME;
    }
}

export function storeTheme(theme: Theme): void {
    try {
        localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
        // Without storage the next visit starts from the default theme.
    }
}

/** Without a stored choice, the first browser language the interface has. */
export function readStoredLocale(): Locale {
    try {
        const parsed = localeSchema.safeParse(
            localStorage.getItem(LOCALE_STORAGE_KEY),
        );

        if (parsed.success) {
            return parsed.data;
        }
    } catch {
        // Falls through to the browser languages.
    }

    return browserLocale();
}

export function storeLocale(locale: Locale): void {
    try {
        localStorage.setItem(LOCALE_STORAGE_KEY, locale);
    } catch {
        // Without storage the next visit starts from the browser language.
    }
}

function browserLocale(): Locale {
    for (const tag of navigator.languages) {
        const language = tag.split('-')[0]?.toLowerCase();
        const match = LOCALES.find((locale) => locale === language);

        if (match !== undefined) {
            return match;
        }
    }

    return SOURCE_LOCALE;
}
