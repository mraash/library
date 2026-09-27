import type { HelloMessage } from '@coorpus/rest-contract';
import { Injectable, NotFoundException } from '@nestjs/common';

import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class HelloService {
    public constructor(private readonly prisma: PrismaService) {}

    public async getMessage(): Promise<HelloMessage> {
        const message = await this.prisma.helloMessage.findFirst();

        if (message === null) {
            throw new NotFoundException('No hello message has been seeded');
        }

        return message;
    }
}
