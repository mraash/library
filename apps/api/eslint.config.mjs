import { nest } from '@coorpus/eslint-config/nest';
import tseslint from 'typescript-eslint';

export default [
    ...nest,
    {
        // The project service is a single instance per ESLint run, so this
        // allowlist is repo-wide for this package, not scoped per file: it
        // replaces the shared list with the shared entries plus this
        // package's test setup, which tsconfig.json (the build config)
        // deliberately excludes.
        languageOptions: {
            parserOptions: {
                projectService: {
                    allowDefaultProject: [
                        '*.js',
                        '*.mjs',
                        'prisma.config.ts',
                        'prisma/seed.ts',
                        'vitest.config.mts',
                        'test/ebook.e2e-spec.ts',
                    ],
                },
            },
        },
    },
    {
        // The default project has no real module resolution, so type-aware
        // rules see everything as untyped; turn them off for just these files.
        files: ['test/ebook.e2e-spec.ts', 'vitest.config.mts'],
        ...tseslint.configs.disableTypeChecked,
    },
];
