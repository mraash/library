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

/**
 * A language as a select lists it: its name with its code, or the code alone
 * when the browser knows no name for it.
 */
export function languageLabel(code: string): string {
    const name = displayNames().of(code);

    return name === undefined ? code : `${name} (${code})`;
}

/** Every language but the given ones, by name; those without a name last. */
export function otherLanguages(codes: readonly string[]): string[] {
    const names = displayNames();

    return LANGUAGE_CODES.filter((code) => !codes.includes(code)).sort(
        (left, right) => {
            const leftName = names.of(left);
            const rightName = names.of(right);

            return leftName === undefined || rightName === undefined
                ? Number(leftName === undefined) -
                      Number(rightName === undefined)
                : leftName.localeCompare(rightName, i18n.locale);
        },
    );
}
