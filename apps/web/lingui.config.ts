import { defineConfig } from '@lingui/conf';

import { LOCALES, SOURCE_LOCALE } from './src/lib/locale';

export default defineConfig({
    sourceLocale: SOURCE_LOCALE,
    locales: [...LOCALES],
    fallbackLocales: { default: SOURCE_LOCALE },
    catalogs: [
        {
            path: '<rootDir>/src/locales/{locale}',
            include: ['<rootDir>/src'],
        },
    ],
});
