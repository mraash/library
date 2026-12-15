import { randomUUID } from 'node:crypto';

import type { Session } from '@coorpus/rest-contract';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { AppModule } from '../src/app.module';
import { SessionService } from '../src/features/auth/session.service';
import { PrismaService } from '../src/prisma/prisma.service';
import { createConfirmedUser, type Server } from './e2e-helpers';

/** The password createConfirmedUser signs up with. */
const CURRENT_PASSWORD = 'correct horse battery staple';
const NEW_PASSWORD = 'a brand new passphrase';

describe('password change (e2e)', () => {
    const email = `password-change-${randomUUID()}@example.com`;
    const googleOnlyEmail = `password-change-google-${randomUUID()}@example.com`;

    let app: INestApplication;
    let server: Server;
    let prisma: PrismaService;

    async function logIn(password: string): Promise<Session> {
        const response = await request(server)
            .post('/auth/log-in')
            .send({ email, password })
            .expect(200);

        return response.body as Session;
    }

    function changePassword(accessToken: string, body: object): request.Test {
        return request(server)
            .put('/auth/password')
            .set('Authorization', `Bearer ${accessToken}`)
            .send(body);
    }

    beforeAll(async () => {
        const moduleRef = await Test.createTestingModule({
            imports: [AppModule],
        }).compile();

        app = moduleRef.createNestApplication();
        await app.init();
        server = app.getHttpServer() as Server;

        prisma = app.get(PrismaService);
        await createConfirmedUser(server, prisma, email);
    });

    afterAll(async () => {
        await prisma.user.deleteMany({
            where: { email: { in: [email, googleOnlyEmail] } },
        });
        await app.close();
    });

    it('needs an access token', async () => {
        await request(server)
            .put('/auth/password')
            .send({
                currentPassword: CURRENT_PASSWORD,
                newPassword: NEW_PASSWORD,
            })
            .expect(401);
    });

    it('refuses a wrong current password and keeps the old one', async () => {
        const session = await logIn(CURRENT_PASSWORD);

        await changePassword(session.accessToken, {
            currentPassword: 'not the password',
            newPassword: NEW_PASSWORD,
        }).expect(403);

        await logIn(CURRENT_PASSWORD);
    });

    it('refuses a new password shorter than the minimum', async () => {
        const session = await logIn(CURRENT_PASSWORD);

        await changePassword(session.accessToken, {
            currentPassword: CURRENT_PASSWORD,
            newPassword: 'short',
        }).expect(400);
    });

    it('changes the password, ends the other sessions and returns a new one', async () => {
        const other = await logIn(CURRENT_PASSWORD);
        const current = await logIn(CURRENT_PASSWORD);

        const response = await changePassword(current.accessToken, {
            currentPassword: CURRENT_PASSWORD,
            newPassword: NEW_PASSWORD,
        }).expect(200);
        const replacement = response.body as Session;

        expect(replacement.user.email).toBe(email);

        // The replacement first: replaying a revoked token ends every
        // session of the user, the replacement included.
        await request(server)
            .post('/auth/refresh')
            .send({ refreshToken: replacement.refreshToken })
            .expect(200);
        await request(server)
            .post('/auth/refresh')
            .send({ refreshToken: other.refreshToken })
            .expect(401);

        await request(server)
            .post('/auth/log-in')
            .send({ email, password: CURRENT_PASSWORD })
            .expect(401);
        await logIn(NEW_PASSWORD);
    });

    it('refuses an account that has no password', async () => {
        const user = await prisma.user.create({
            data: {
                email: googleOnlyEmail,
                googleId: randomUUID(),
                emailConfirmedAt: new Date(),
            },
        });
        // Such an account signs in through Google; its session is issued
        // directly, as the Google callback would.
        const session = await app
            .get(SessionService)
            .issue({ id: user.id, email: user.email });

        await changePassword(session.accessToken, {
            currentPassword: 'anything at all',
            newPassword: NEW_PASSWORD,
        }).expect(409);
    });
});
