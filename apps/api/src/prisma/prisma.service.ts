import { PrismaClient } from '@coorpus/prisma-client';
import {
    Injectable,
    type OnModuleDestroy,
    type OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaPg } from '@prisma/adapter-pg';

@Injectable()
export class PrismaService
    extends PrismaClient
    implements OnModuleInit, OnModuleDestroy
{
    public constructor(config: ConfigService) {
        super({
            adapter: new PrismaPg({
                connectionString: config.getOrThrow<string>('DATABASE_URL'),
            }),
        });
    }

    public async onModuleInit(): Promise<void> {
        await this.$connect();
    }

    public async onModuleDestroy(): Promise<void> {
        await this.$disconnect();
    }
}
