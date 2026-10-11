import { i18n } from '@lingui/core';

import { SOURCE_LOCALE } from '../../lib/locale';

/** Every ISO 639-1 code: the languages a picker offers. */
// prettier-ignore
const ISO_639_1_CODES: readonly string[] = [
    'aa', 'ab', 'ae', 'af', 'ak', 'am', 'an', 'ar', 'as', 'av', 'ay', 'az',
    'ba', 'be', 'bg', 'bi', 'bm', 'bn', 'bo', 'br', 'bs', 'ca', 'ce', 'ch',
    'co', 'cr', 'cs', 'cu', 'cv', 'cy', 'da', 'de', 'dv', 'dz', 'ee', 'el',
    'en', 'eo', 'es', 'et', 'eu', 'fa', 'ff', 'fi', 'fj', 'fo', 'fr', 'fy',
    'ga', 'gd', 'gl', 'gn', 'gu', 'gv', 'ha', 'he', 'hi', 'ho', 'hr', 'ht',
    'hu', 'hy', 'hz', 'ia', 'id', 'ie', 'ig', 'ii', 'ik', 'io', 'is', 'it',
    'iu', 'ja', 'jv', 'ka', 'kg', 'ki', 'kj', 'kk', 'kl', 'km', 'kn', 'ko',
    'kr', 'ks', 'ku', 'kv', 'kw', 'ky', 'la', 'lb', 'lg', 'li', 'ln', 'lo',
    'lt', 'lu', 'lv', 'mg', 'mh', 'mi', 'mk', 'ml', 'mn', 'mr', 'ms', 'mt',
    'my', 'na', 'nb', 'nd', 'ne', 'ng', 'nl', 'nn', 'no', 'nr', 'nv', 'ny',
    'oc', 'oj', 'om', 'or', 'os', 'pa', 'pi', 'pl', 'ps', 'pt', 'qu', 'rm',
    'rn', 'ro', 'ru', 'rw', 'sa', 'sc', 'sd', 'se', 'sg', 'si', 'sk', 'sl',
    'sm', 'sn', 'so', 'sq', 'sr', 'ss', 'st', 'su', 'sv', 'sw', 'ta', 'te',
    'tg', 'th', 'ti', 'tk', 'tl', 'tn', 'to', 'tr', 'ts', 'tt', 'tw', 'ty',
    'ug', 'uk', 'ur', 'uz', 've', 'vi', 'vo', 'wa', 'wo', 'xh', 'yi', 'yo',
    'za', 'zh', 'zu',
];

const displayNamesByLocale = new Map<string, Intl.DisplayNames>();

/**
 * Language names in the interface language. A browser without names in it
 * (Latin, mostly) gives them in the source language instead.
 */
function displayNames(): Intl.DisplayNames {
    const locale = i18n.locale;
    let names = displayNamesByLocale.get(locale);

    if (names === undefined) {
        names = new Intl.DisplayNames([locale, SOURCE_LOCALE], {
            type: 'language',
            fallback: 'none',
        });
        displayNamesByLocale.set(locale, names);
    }

    return names;
}

/** A language's name, or null when the browser knows none for the code. */
function knownName(code: string): string | null {
    try {
        return displayNames().of(code) ?? null;
    } catch {
        return null;
    }
}

/** A language code as a name, or the code itself when it has none. */
export function languageName(code: string): string {
    return knownName(code) ?? code;
}

export interface LanguageOption {
    readonly code: string;
    readonly name: string;
}

/**
 * The picker's languages by name. A code the browser has no name for is
 * left out, except the current value, which is always on the list.
 */
export function languageOptions(current: string | null): LanguageOption[] {
    const options = ISO_639_1_CODES.flatMap((code) => {
        const name = knownName(code);

        return name === null || code === current ? [] : [{ code, name }];
    });

    if (current !== null) {
        options.push({ code: current, name: languageName(current) });
    }

    return options.sort((left, right) =>
        left.name.localeCompare(right.name, i18n.locale),
    );
}
