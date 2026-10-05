import type { Session } from '@coorpus/rest-contract';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';

import type { Env } from '../../config/env';
import { PrismaService } from '../../prisma/prisma.service';
import { createSecretToken, hashSecretToken } from './secret-token';

interface SessionUser {
    readonly id: string;
    readonly email: string;
}

export interface AccessTokenPayload {
    readonly sub: string;
}

/**
 * Issues, rotates and revokes sessions. The access token is a short-lived JWT;
 * the refresh token is an opaque secret stored hashed and replaced on every
 * use, so a stolen refresh token stops working once its owner refreshes.
 */
@Injectable()
export class SessionService {
    public constructor(
        private readonly prisma: PrismaService,
        private readonly jwt: JwtService,
        private readonly config: ConfigService<Env, true>,
    ) {}

    public async issue(user: SessionUser): Promise<Session> {
        const accessTokenExpiresInSeconds = this.config.get(
            'ACCESS_TOKEN_TTL_SECONDS',
            { infer: true },
        );
        const payload: AccessTokenPayload = { sub: user.id };
        const accessToken = await this.jwt.signAsync(payload, {
            expiresIn: accessTokenExpiresInSeconds,
        });
        const refreshToken = createSecretToken();

        await this.prisma.refreshToken.create({
            data: {
                userId: user.id,
                tokenHash: hashSecretToken(refreshToken),
                expiresAt: this.refreshTokenExpiry(),
            },
        });

        return {
            user: { id: user.id, email: user.email },
            accessToken,
            accessTokenExpiresInSeconds,
            refreshToken,
        };
    }

    public async rotate(refreshToken: string): Promise<Session> {
        const stored = await this.prisma.refreshToken.findUnique({
            where: { tokenHash: hashSecretToken(refreshToken) },
            include: { user: true },
        });

        if (stored === null) {
            throw new UnauthorizedException('Unknown refresh token');
        }

        if (stored.revokedAt !== null) {
            // A revoked token can only be replayed by someone who kept a copy.
            // Every session of that user ends.
            await this.revokeAllOf(stored.userId);

            throw new UnauthorizedException('Refresh token was already used');
        }

        if (stored.expiresAt.getTime() <= Date.now()) {
            throw new UnauthorizedException('Refresh token has expired');
        }

        await this.prisma.refreshToken.update({
            where: { id: stored.id },
            data: { revokedAt: new Date() },
        });

        return this.issue(stored.user);
    }

    public async revoke(refreshToken: string): Promise<void> {
        await this.prisma.refreshToken.updateMany({
            where: {
                tokenHash: hashSecretToken(refreshToken),
                revokedAt: null,
            },
            data: { revokedAt: new Date() },
        });
    }

    public async revokeAllOf(userId: string): Promise<void> {
        await this.prisma.refreshToken.updateMany({
            where: { userId, revokedAt: null },
            data: { revokedAt: new Date() },
        });
    }

    private refreshTokenExpiry(): Date {
        const ttlSeconds = this.config.get('REFRESH_TOKEN_TTL_SECONDS', {
            infer: true,
        });

        return new Date(Date.now() + ttlSeconds * 1000);
    }
}
