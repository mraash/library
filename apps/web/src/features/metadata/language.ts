import { LANGUAGE_CODES } from '@coorpus/rest-contract';
import { i18n } from '@lingui/core';

import { SOURCE_LOCALE } from '../../lib/locale';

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
    const options = LANGUAGE_CODES.flatMap((code) => {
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
