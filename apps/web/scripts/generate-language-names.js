/**
 * Writes the names of the languages a book can be in, one file for each
 * interface language, out of the locale data that Node.js carries. Browsers
 * carry far fewer names. A language without a name is left out, and an
 * interface language that Node.js does not know gets no file.
 */
import { writeFile } from 'node:fs/promises';
import { URL } from 'node:url';

import { LANGUAGE_CODES } from '@coorpus/rest-contract';

import { LOCALES, SOURCE_LOCALE } from '../src/lib/locale.ts';

const OUTPUT_DIRECTORY = new URL('../src/locales/languages/', import.meta.url);

const JSON_INDENT = 2;

/** @param {string} locale */
function displayNames(locale) {
    return new Intl.DisplayNames([locale], {
        type: 'language',
        fallback: 'none',
    });
}

const sourceNames = displayNames(SOURCE_LOCALE);

for (const locale of Intl.DisplayNames.supportedLocalesOf([...LOCALES])) {
    const localeNames = displayNames(locale);
    const names = Object.fromEntries(
        LANGUAGE_CODES.map((code) => [
            code,
            localeNames.of(code) ?? sourceNames.of(code),
        ]).filter(([, name]) => name !== undefined),
    );

    await writeFile(
        new URL(`${locale}.json`, OUTPUT_DIRECTORY),
        `${JSON.stringify(names, null, JSON_INDENT)}\n`,
    );
}
