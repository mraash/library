import { lingui } from '@lingui/vite-plugin';
import { defineConfig } from 'vitest/config';

export default defineConfig({
    // Modules under test use the Lingui macros, which only run compiled.
    plugins: [lingui({ macroTransform: true })],
    test: {
        include: ['test/**/*.spec.ts'],
        environment: 'jsdom',
    },
});
