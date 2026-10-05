import {
    type User,
    type VerificationToken,
    VerificationTokenPurpose,
} from '@coorpus/prisma-client';
import { Injectable } from '@nestjs/common';

import { PrismaService } from '../../prisma/prisma.service';
import { createSecretToken, hashSecretToken } from './secret-token';

type TokenWithUser = VerificationToken & { user: User };

/**
 * Single-use tokens delivered by email. Issuing a token invalidates the ones
 * issued before it, so only the newest link in a mailbox still works.
 */
@Injectable()
export class VerificationTokenService {
    public constructor(private readonly prisma: PrismaService) {}

    /** Returns the token to put in the email; only its hash is stored. */
    public async issue(
        userId: string,
        purpose: VerificationTokenPurpose,
        ttlSeconds: number,
    ): Promise<string> {
        const token = createSecretToken();
        const now = new Date();

        await this.prisma.$transaction([
            this.prisma.verificationToken.updateMany({
                where: { userId, purpose, usedAt: null },
                data: { usedAt: now },
            }),
            this.prisma.verificationToken.create({
                data: {
                    userId,
                    purpose,
                    tokenHash: hashSecretToken(token),
                    expiresAt: new Date(now.getTime() + ttlSeconds * 1000),
                },
            }),
        ]);

        return token;
    }

    public async findUsable(
        token: string,
        purpose: VerificationTokenPurpose,
    ): Promise<TokenWithUser | null> {
        const stored = await this.find(token, purpose);

        if (stored === null) {
            return null;
        }

        const usable =
            stored.usedAt === null && stored.expiresAt.getTime() > Date.now();

        return usable ? stored : null;
    }

    /** Includes used and expired tokens, which name the user they belong to. */
    public async find(
        token: string,
        purpose: VerificationTokenPurpose,
    ): Promise<TokenWithUser | null> {
        return this.prisma.verificationToken.findFirst({
            where: { tokenHash: hashSecretToken(token), purpose },
            include: { user: true },
        });
    }

    public async markUsed(id: string): Promise<void> {
        await this.prisma.verificationToken.update({
            where: { id },
            data: { usedAt: new Date() },
        });
    }

    /**
     * Seconds left before another token of this purpose may be issued, or 0
     * when one may be issued now.
     */
    public async cooldownRemainingSeconds(
        userId: string,
        purpose: VerificationTokenPurpose,
        cooldownSeconds: number,
    ): Promise<number> {
        const latest = await this.prisma.verificationToken.findFirst({
            where: { userId, purpose },
            orderBy: { createdAt: 'desc' },
        });

        if (latest === null) {
            return 0;
        }

        const elapsedSeconds = (Date.now() - latest.createdAt.getTime()) / 1000;

        return Math.max(0, Math.ceil(cooldownSeconds - elapsedSeconds));
    }
}
