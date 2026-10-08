import request from 'supertest';

import type { PrismaService } from '../src/prisma/prisma.service';

const PASSWORD = 'correct horse battery staple';

export type Server = Parameters<typeof request>[0];

export interface LoggedIn {
    readonly accessToken: string;
    readonly userId: string;
}

export async function createConfirmedUser(
    server: Server,
    prisma: PrismaService,
    email: string,
): Promise<LoggedIn> {
    await request(server)
        .post('/auth/sign-up')
        .send({ email, password: PASSWORD })
        .expect(201);

    await prisma.user.update({
        where: { email },
        data: { emailConfirmedAt: new Date() },
    });

    const response = await request(server)
        .post('/auth/log-in')
        .send({ email, password: PASSWORD })
        .expect(200);

    const body = response.body as {
        user: { id: string };
        accessToken: string;
    };

    return { accessToken: body.accessToken, userId: body.user.id };
}
