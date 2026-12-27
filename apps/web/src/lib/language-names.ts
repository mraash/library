import { i18n } from '@lingui/core';

import type { Locale } from './locale';

/** Language names by language code. */
type LanguageNames = Readonly<Partial<Record<string, string>>>;

type LanguageNamesModule = Readonly<{ default: LanguageNames }>;

/** Generated files, each its own chunk. There are no names in Latin. */
const FILES: Readonly<Record<Locale, () => Promise<LanguageNamesModule>>> = {
    en: () => import('../locales/languages/en.json'),
    ru: () => import('../locales/languages/ru.json'),
    lv: () => import('../locales/languages/lv.json'),
    la: () => import('../locales/languages/en.json'),
};

const namesByLocale = new Map<string, LanguageNames>();

/** Loads the language names that an interface language shows. */
export async function loadLanguageNames(locale: Locale): Promise<void> {
    const { default: names } = await FILES[locale]();

    namesByLocale.set(locale, names);
}

/** The name in the interface language; undefined when there is none. */
export function languageName(code: string): string | undefined {
    return namesByLocale.get(i18n.locale)?.[code];
}
