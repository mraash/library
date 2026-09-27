import { PrismaClient } from '@coorpus/prisma-client';
import { PrismaPg } from '@prisma/adapter-pg';

const connectionString = process.env.DATABASE_URL;

if (connectionString === undefined) {
    throw new Error('DATABASE_URL is not set');
}

const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString }),
});

async function seed(): Promise<void> {
    const existing = await prisma.helloMessage.findFirst();

    if (existing !== null) {
        return;
    }

    await prisma.helloMessage.create({
        data: { text: 'Hello world from PostgreSQL' },
    });
}

seed()
    .catch((error: unknown) => {
        console.error(error);
        process.exitCode = 1;
    })
    .finally(() => {
        void prisma.$disconnect();
    });
