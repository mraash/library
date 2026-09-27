import js from '@eslint/js';
import prettier from 'eslint-config-prettier/flat';
import simpleImportSort from 'eslint-plugin-simple-import-sort';
import tseslint from 'typescript-eslint';

export const base = tseslint.config(
    { ignores: ['dist/**'] },
    js.configs.recommended,
    tseslint.configs.strictTypeChecked,
    tseslint.configs.stylisticTypeChecked,
    {
        languageOptions: {
            parserOptions: {
                projectService: {
                    // Config files that live outside a package's compiled sources.
                    allowDefaultProject: [
                        '*.js',
                        '*.mjs',
                        'prisma.config.ts',
                        'prisma/seed.ts',
                    ],
                },
            },
        },
        plugins: {
            'simple-import-sort': simpleImportSort,
        },
        rules: {
            'simple-import-sort/imports': 'error',
            'simple-import-sort/exports': 'error',
            '@typescript-eslint/explicit-module-boundary-types': 'error',
        },
    },
    {
        files: ['**/*.js'],
        extends: [tseslint.configs.disableTypeChecked],
        rules: {
            '@typescript-eslint/explicit-module-boundary-types': 'off',
        },
    },
    prettier,
);
