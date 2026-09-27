import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import tseslint from 'typescript-eslint';

import { base } from './base.js';

export const react = tseslint.config(
    base,
    reactHooks.configs.flat['recommended-latest'],
    reactRefresh.configs.vite,
);
