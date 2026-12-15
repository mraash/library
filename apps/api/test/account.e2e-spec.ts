import { randomUUID } from 'node:crypto';

import type { Account } from '@coorpus/rest-contract';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { AppModule } from '../src/app.module';
import { SessionService } from '../src/features/auth/session.service';
import { PrismaService } from '../src/prisma/prisma.service';
import { createConfirmedUser, type Server } from './e2e-helpers';

const NEW_PASSWORD = 'a password of my own';

describe('account (e2e)', () => {
    const passwordEmail = `account-password-${randomUUID()}@example.com`;
    const googleOnlyEmail = `account-google-${randomUUID()}@example.com`;

    let app: INestApplication;
    let server: Server;
    let prisma: PrismaService;
    let passwordAccessToken: string;
    let googleOnlyAccessToken: string;

    async function me(accessToken: string): Promise<Account> {
        const response = await request(server)
            .get('/auth/me')
            .set('Authorization', `Bearer ${accessToken}`)
            .expect(200);

        return response.body as Account;
    }

    function setPassword(accessToken: string, body: object): request.Test {
        return request(server)
            .post('/auth/password')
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

        passwordAccessToken = (
            await createConfirmedUser(server, prisma, passwordEmail)
        ).accessToken;

        // An account that signs in through Google; its session is issued
        // directly, as the Google callback would.
        const googleOnly = await prisma.user.create({
            data: {
                email: googleOnlyEmail,
                googleId: randomUUID(),
                emailConfirmedAt: new Date(),
            },
        });

        googleOnlyAccessToken = (
            await app
                .get(SessionService)
                .issue({ id: googleOnly.id, email: googleOnly.email })
        ).accessToken;
    });

    afterAll(async () => {
        await prisma.user.deleteMany({
            where: { email: { in: [passwordEmail, googleOnlyEmail] } },
        });
        await app.close();
    });

    it('tells how an account with a password signs in', async () => {
        expect(await me(passwordAccessToken)).toMatchObject({
            email: passwordEmail,
            emailConfirmed: true,
            hasPassword: true,
            googleLinked: false,
        });
    });

    it('tells how an account that only uses Google signs in', async () => {
        expect(await me(googleOnlyAccessToken)).toMatchObject({
            email: googleOnlyEmail,
            emailConfirmed: true,
            hasPassword: false,
            googleLinked: true,
        });
    });

    it('refuses to set a password over an existing one', async () => {
        await setPassword(passwordAccessToken, {
            newPassword: NEW_PASSWORD,
        }).expect(409);
    });

    it('refuses a new password shorter than the minimum', async () => {
        await setPassword(googleOnlyAccessToken, {
            newPassword: 'short',
        }).expect(400);
    });

    it('sets a password that then logs in, once', async () => {
        await setPassword(googleOnlyAccessToken, {
            newPassword: NEW_PASSWORD,
        }).expect(204);

        expect((await me(googleOnlyAccessToken)).hasPassword).toBe(true);

        await request(server)
            .post('/auth/log-in')
            .send({ email: googleOnlyEmail, password: NEW_PASSWORD })
            .expect(200);

        await setPassword(googleOnlyAccessToken, {
            newPassword: NEW_PASSWORD,
        }).expect(409);
    });
});
