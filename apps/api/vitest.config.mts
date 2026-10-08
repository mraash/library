import { defineConfig } from 'vitest/config';

export default defineConfig({
    test: {
        include: ['test/**/*.spec.ts', 'test/**/*.e2e-spec.ts'],
        environment: 'node',
        testTimeout: 15000,
        // Matches the skip the global ThrottlerGuard already grants NODE_ENV=test.
        env: { NODE_ENV: 'test' },
    },
});
