import { i18n, type Messages } from '@lingui/core';

import { loadLanguageNames } from './language-names';
import type { Locale } from './locale';

type CatalogModule = Readonly<{ messages: Messages }>;

/** Each catalog is its own chunk, loaded only when its language is chosen. */
const CATALOGS: Readonly<Record<Locale, () => Promise<CatalogModule>>> = {
    en: () => import('../locales/en.po'),
    ru: () => import('../locales/ru.po'),
    lv: () => import('../locales/lv.po'),
    la: () => import('../locales/la.po'),
};

/** Loads what a language's interface shows, then switches to it. */
export async function activateLocale(locale: Locale): Promise<void> {
    const [{ messages }] = await Promise.all([
        CATALOGS[locale](),
        loadLanguageNames(locale),
    ]);

    i18n.loadAndActivate({ locale, messages });
    document.documentElement.lang = locale;
}
