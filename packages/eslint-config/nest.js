import tseslint from 'typescript-eslint';

import { base } from './base.js';

export const nest = tseslint.config(base, {
    files: ['**/*.ts'],
    rules: {
        // NestJS modules are intentionally empty decorated classes.
        '@typescript-eslint/no-extraneous-class': 'off',
    },
});
