import { z } from 'zod';

/**
 * The interface languages (E-09). English is the source language: every
 * message is written in it, and it fills in whatever a catalog lacks.
 */
export const LOCALES = ['en', 'ru', 'lv', 'la'] as const;

export const SOURCE_LOCALE = 'en';

export const localeSchema = z.enum(LOCALES);

export type Locale = z.infer<typeof localeSchema>;

/** Each language by its own name, so it can be found whatever is active. */
export const LOCALE_NAMES: Readonly<Record<Locale, string>> = {
    en: 'English',
    ru: 'Русский',
    lv: 'Latviešu',
    la: 'Latina',
};

/** The same languages where only a short label fits. */
export const LOCALE_ABBREVIATIONS: Readonly<Record<Locale, string>> = {
    en: 'ENG',
    ru: 'RU',
    lv: 'LV',
    la: 'LA',
};
