import { randomUUID } from 'node:crypto';

import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { AppModule } from '../src/app.module';
import { AuthService } from '../src/features/auth/auth.service';
import { PrismaService } from '../src/prisma/prisma.service';
import { createConfirmedUser, type Server } from './e2e-helpers';

/** The password createConfirmedUser signs up with. */
const CONFIRMED_PASSWORD = 'correct horse battery staple';
const UNCONFIRMED_PASSWORD = 'set by someone else';

/**
 * Google sign-in reaches the service through Google's redirect, which a test
 * cannot follow, so the service is called with the identity Google would give.
 */
describe('linking Google to an existing account (e2e)', () => {
    const unconfirmedEmail = `google-link-unconfirmed-${randomUUID()}@example.com`;
    const confirmedEmail = `google-link-confirmed-${randomUUID()}@example.com`;

    let app: INestApplication;
    let server: Server;
    let prisma: PrismaService;
    let auth: AuthService;

    beforeAll(async () => {
        const moduleRef = await Test.createTestingModule({
            imports: [AppModule],
        }).compile();

        app = moduleRef.createNestApplication();
        await app.init();
        server = app.getHttpServer() as Server;

        prisma = app.get(PrismaService);
        auth = app.get(AuthService);
    });

    afterAll(async () => {
        await prisma.user.deleteMany({
            where: { email: { in: [unconfirmedEmail, confirmedEmail] } },
        });
        await app.close();
    });

    it('removes the password of an unconfirmed account and says so', async () => {
        await request(server)
            .post('/auth/sign-up')
            .send({ email: unconfirmedEmail, password: UNCONFIRMED_PASSWORD })
            .expect(201);

        const result = await auth.logInWithGoogle({
            googleId: randomUUID(),
            email: unconfirmedEmail,
            emailVerified: true,
        });

        expect(result.passwordRemoved).toBe(true);
        expect(result.session.user.email).toBe(unconfirmedEmail);

        const user = await prisma.user.findUniqueOrThrow({
            where: { email: unconfirmedEmail },
        });

        expect(user.passwordHash).toBeNull();
        expect(user.emailConfirmedAt).not.toBeNull();

        await request(server)
            .post('/auth/log-in')
            .send({ email: unconfirmedEmail, password: UNCONFIRMED_PASSWORD })
            .expect(401);
    });

    it('keeps the password of a confirmed account', async () => {
        await createConfirmedUser(server, prisma, confirmedEmail);

        const result = await auth.logInWithGoogle({
            googleId: randomUUID(),
            email: confirmedEmail,
            emailVerified: true,
        });

        expect(result.passwordRemoved).toBe(false);

        await request(server)
            .post('/auth/log-in')
            .send({ email: confirmedEmail, password: CONFIRMED_PASSWORD })
            .expect(200);
    });

    it('reports nothing removed when an already linked account signs in again', async () => {
        const user = await prisma.user.findUniqueOrThrow({
            where: { email: unconfirmedEmail },
        });

        const result = await auth.logInWithGoogle({
            googleId: user.googleId ?? '',
            email: unconfirmedEmail,
            emailVerified: true,
        });

        expect(result.passwordRemoved).toBe(false);
        expect(result.session.user.id).toBe(user.id);
    });
});
