import { LANGUAGE_CODES } from '@coorpus/rest-contract';
import { i18n } from '@lingui/core';

import { languageName } from '../../lib/language-names';

/** The languages offered before all the others. */
// prettier-ignore
export const COMMON_LANGUAGE_CODES: readonly string[] = [
    // Europe
    'be', 'bg', 'bs', 'ca', 'cs', 'da', 'de', 'el', 'en', 'es', 'et', 'fi',
    'fr', 'ga', 'hr', 'hu', 'is', 'it', 'lt', 'lv', 'mk', 'mt', 'nl', 'no',
    'pl', 'pt', 'ro', 'ru', 'sk', 'sl', 'sq', 'sr', 'sv', 'uk',
    // The rest of the world
    'ar', 'az', 'bn', 'fa', 'he', 'hi', 'hy', 'id', 'ja', 'ka', 'kk', 'ko',
    'tr', 'vi', 'zh',
    // Ancient
    'grc', 'la',
];

/**
 * A language as a select lists it: its name with its code, or the code alone
 * when it has no name.
 */
export function languageLabel(code: string): string {
    const name = languageName(code);

    return name === undefined ? code : `${name} (${code})`;
}

/** The common languages but the given ones, by name. */
export function commonLanguages(except: readonly string[]): string[] {
    return sortedByName(
        COMMON_LANGUAGE_CODES.filter((code) => !except.includes(code)),
    );
}

/**
 * The languages that are not common but the given ones, by name. Those without
 * a name, mostly families of languages, are left out.
 */
export function rareLanguages(except: readonly string[]): string[] {
    return sortedByName(
        LANGUAGE_CODES.filter(
            (code) =>
                languageName(code) !== undefined &&
                !COMMON_LANGUAGE_CODES.includes(code) &&
                !except.includes(code),
        ),
    );
}

function sortedByName(codes: readonly string[]): string[] {
    const { compare } = new Intl.Collator(i18n.locale);

    return codes.toSorted((left, right) =>
        compare(languageLabel(left), languageLabel(right)),
    );
}
