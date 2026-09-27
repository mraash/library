import { config as loadEnv } from 'dotenv';
import { expand as expandEnv } from 'dotenv-expand';
import { defineConfig } from 'prisma/config';

expandEnv(loadEnv({ path: ['../../.env', '.env'] }));

export default defineConfig({
    schema: 'prisma/schema.prisma',
    datasource: {
        // Left undefined during `prisma generate`, which needs no connection.
        url: process.env.DATABASE_URL,
    },
    migrations: {
        seed: 'tsx prisma/seed.ts',
    },
});
