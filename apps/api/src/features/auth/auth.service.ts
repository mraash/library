import { type User, VerificationTokenPurpose } from '@coorpus/prisma-client';
import type {
    CredentialsRequest,
    EmailConfirmationResult,
    EmailDelivery,
    EmailRequest,
    PasswordChangeRequest,
    PasswordResetResult,
    PasswordResetTicket,
    PasswordSetRequest,
    Session,
} from '@coorpus/rest-contract';
import {
    ConflictException,
    ForbiddenException,
    Injectable,
    UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import type { Env } from '../../config/env';
import { PrismaService } from '../../prisma/prisma.service';
import { defaultStatusesCreate } from '../organization/default-statuses';
import { AuthMailerService } from './auth-mailer.service';
import { PasswordHasherService } from './password-hasher.service';
import { SessionService } from './session.service';
import { VerificationTokenService } from './verification-token.service';

/** What the Google strategy hands over once Google has authenticated someone. */
export interface GoogleIdentity {
    readonly googleId: string;
    readonly email: string;
    readonly emailVerified: boolean;
}

export interface GoogleSignInResult {
    readonly session: Session;
    /** The account's password was removed while linking; the user is told. */
    readonly passwordRemoved: boolean;
}

@Injectable()
export class AuthService {
    public constructor(
        private readonly prisma: PrismaService,
        private readonly config: ConfigService<Env, true>,
        private readonly passwordHasher: PasswordHasherService,
        private readonly sessions: SessionService,
        private readonly verificationTokens: VerificationTokenService,
        private readonly mailer: AuthMailerService,
    ) {}

    /**
     * Creates an account and sends a confirmation link. Signing up again for an
     * address that was never confirmed replaces its password and sends a new
     * link, so a mistyped password on the first attempt is not a dead end.
     */
    public async signUp(request: CredentialsRequest): Promise<EmailDelivery> {
        const existing = await this.prisma.user.findUnique({
            where: { email: request.email },
        });
        const passwordHash = await this.passwordHasher.hash(request.password);

        if (existing === null) {
            const created = await this.prisma.user.create({
                data: {
                    email: request.email,
                    passwordHash,
                    statuses: defaultStatusesCreate(),
                },
            });

            return this.sendEmailConfirmation(created);
        }

        if (existing.emailConfirmedAt !== null) {
            throw new ConflictException('This email is already registered');
        }

        const updated = await this.prisma.user.update({
            where: { id: existing.id },
            data: { passwordHash },
        });

        return this.sendEmailConfirmation(updated);
    }

    public async resendEmailConfirmation(
        request: EmailRequest,
    ): Promise<EmailDelivery> {
        const unconfirmed = await this.prisma.user.findFirst({
            where: { email: request.email, emailConfirmedAt: null },
        });

        if (unconfirmed === null) {
            // Nothing to confirm. The answer stays the same either way, so the
            // screen cannot be used to find out which addresses are registered.
            return { retryAfterSeconds: this.resendCooldownSeconds() };
        }

        return this.sendEmailConfirmation(unconfirmed);
    }

    public async confirmEmail(token: string): Promise<EmailConfirmationResult> {
        const purpose = VerificationTokenPurpose.EMAIL_CONFIRMATION;
        const usable = await this.verificationTokens.findUsable(token, purpose);

        if (usable !== null) {
            await this.verificationTokens.markUsed(usable.id);

            const user =
                usable.user.emailConfirmedAt === null
                    ? await this.prisma.user.update({
                          where: { id: usable.user.id },
                          data: { emailConfirmedAt: new Date() },
                      })
                    : usable.user;

            return { status: 'confirmed', session: await this.issue(user) };
        }

        const stored = await this.verificationTokens.find(token, purpose);

        if (stored !== null && stored.user.emailConfirmedAt !== null) {
            return { status: 'already-confirmed' };
        }

        return { status: 'expired', email: stored?.user.email ?? null };
    }

    public async logIn(request: CredentialsRequest): Promise<Session> {
        const user = await this.prisma.user.findUnique({
            where: { email: request.email },
        });

        if (user === null) {
            throw new UnauthorizedException('Email or password is incorrect');
        }

        if (user.passwordHash === null) {
            throw new UnauthorizedException(
                'This account signs in with Google',
            );
        }

        const matches = await this.passwordHasher.matches(
            request.password,
            user.passwordHash,
        );

        if (!matches) {
            throw new UnauthorizedException('Email or password is incorrect');
        }

        if (user.emailConfirmedAt === null) {
            throw new ForbiddenException('Confirm your email address first');
        }

        return this.issue(user);
    }

    public refresh(refreshToken: string): Promise<Session> {
        return this.sessions.rotate(refreshToken);
    }

    public logOut(refreshToken: string): Promise<void> {
        return this.sessions.revoke(refreshToken);
    }

    /**
     * Always answers the same way, whether or not the address belongs to a
     * confirmed account, so the screen cannot be used to enumerate addresses.
     */
    public async requestPasswordReset(
        request: EmailRequest,
    ): Promise<EmailDelivery> {
        const cooldownSeconds = this.resendCooldownSeconds();
        const purpose = VerificationTokenPurpose.PASSWORD_RESET;
        // Only a confirmed address can be reset: an unconfirmed one is not
        // known to belong to the person asking.
        const user = await this.prisma.user.findFirst({
            where: { email: request.email, emailConfirmedAt: { not: null } },
        });

        if (user === null) {
            return { retryAfterSeconds: cooldownSeconds };
        }

        const remaining =
            await this.verificationTokens.cooldownRemainingSeconds(
                user.id,
                purpose,
                cooldownSeconds,
            );

        if (remaining > 0) {
            return { retryAfterSeconds: remaining };
        }

        const token = await this.verificationTokens.issue(
            user.id,
            purpose,
            this.config.get('PASSWORD_RESET_TTL_SECONDS', { infer: true }),
        );

        await this.mailer.sendPasswordReset(user.email, token);

        return { retryAfterSeconds: cooldownSeconds };
    }

    public async inspectPasswordReset(
        token: string,
    ): Promise<PasswordResetTicket> {
        const usable = await this.verificationTokens.findUsable(
            token,
            VerificationTokenPurpose.PASSWORD_RESET,
        );

        if (usable === null) {
            return { status: 'expired' };
        }

        return { status: 'valid', email: usable.user.email };
    }

    /**
     * Sets the new password and ends every other session, because a password
     * reset is how someone takes an account back.
     */
    public async completePasswordReset(
        token: string,
        password: string,
    ): Promise<PasswordResetResult> {
        const usable = await this.verificationTokens.findUsable(
            token,
            VerificationTokenPurpose.PASSWORD_RESET,
        );

        if (usable === null) {
            return { status: 'expired' };
        }

        await this.verificationTokens.markUsed(usable.id);

        const user = await this.prisma.user.update({
            where: { id: usable.user.id },
            data: { passwordHash: await this.passwordHasher.hash(password) },
        });

        await this.sessions.revokeAllOf(user.id);

        return { status: 'reset', session: await this.issue(user) };
    }

    /**
     * Gives a password to an account that only signs in through Google, so it
     * can also log in with its email. An account that has a password changes
     * it with changePassword, which asks for the current one.
     */
    public async setPassword(
        user: User,
        request: PasswordSetRequest,
    ): Promise<void> {
        const passwordHash = await this.passwordHasher.hash(
            request.newPassword,
        );
        // The condition is checked in the update itself, so a password set
        // meanwhile, by another request, is never overwritten.
        const { count } = await this.prisma.user.updateMany({
            where: { id: user.id, passwordHash: null },
            data: { passwordHash },
        });

        if (count === 0) {
            throw new ConflictException('This account already has a password');
        }
    }

    /**
     * Sets a new password for a signed-in user who knows the current one, and
     * ends every other session, so a device that should no longer have access
     * loses it with the old password.
     */
    public async changePassword(
        user: User,
        request: PasswordChangeRequest,
    ): Promise<Session> {
        if (user.passwordHash === null) {
            throw new ConflictException('This account has no password yet');
        }

        const matches = await this.passwordHasher.matches(
            request.currentPassword,
            user.passwordHash,
        );

        if (!matches) {
            // Not 401: the access token is fine, and a 401 would make the
            // client refresh it and send the same wrong password again.
            throw new ForbiddenException('Current password is incorrect');
        }

        const updated = await this.prisma.user.update({
            where: { id: user.id },
            data: {
                passwordHash: await this.passwordHasher.hash(
                    request.newPassword,
                ),
            },
        });

        await this.sessions.revokeAllOf(updated.id);

        return this.issue(updated);
    }

    /**
     * Signs in through Google, linking the Google account to an existing user
     * with the same address when there is one.
     */
    public async logInWithGoogle(
        identity: GoogleIdentity,
    ): Promise<GoogleSignInResult> {
        if (!identity.emailVerified) {
            throw new UnauthorizedException(
                'Google has not verified this email address',
            );
        }

        const linked = await this.prisma.user.findUnique({
            where: { googleId: identity.googleId },
        });

        if (linked !== null) {
            return {
                session: await this.issue(linked),
                passwordRemoved: false,
            };
        }

        const byEmail = await this.prisma.user.findUnique({
            where: { email: identity.email },
        });

        if (byEmail === null) {
            const created = await this.prisma.user.create({
                data: {
                    email: identity.email,
                    googleId: identity.googleId,
                    emailConfirmedAt: new Date(),
                    statuses: defaultStatusesCreate(),
                },
            });

            return {
                session: await this.issue(created),
                passwordRemoved: false,
            };
        }

        if (byEmail.googleId !== null) {
            throw new ConflictException(
                'Another Google account is already linked to this address',
            );
        }

        // Anyone can sign up with an address they do not own; until it is
        // confirmed, nothing proves the password belongs to the address's
        // owner. Google proves that the person linking now is the owner, so a
        // password set by someone else must not keep working.
        const passwordRemoved =
            byEmail.emailConfirmedAt === null && byEmail.passwordHash !== null;

        const updated = await this.prisma.user.update({
            where: { id: byEmail.id },
            data: {
                googleId: identity.googleId,
                emailConfirmedAt: byEmail.emailConfirmedAt ?? new Date(),
                ...(passwordRemoved ? { passwordHash: null } : {}),
            },
        });

        if (passwordRemoved) {
            await this.sessions.revokeAllOf(updated.id);
        }

        return { session: await this.issue(updated), passwordRemoved };
    }

    public findById(id: string): Promise<User | null> {
        return this.prisma.user.findUnique({ where: { id } });
    }

    private async sendEmailConfirmation(user: User): Promise<EmailDelivery> {
        const cooldownSeconds = this.resendCooldownSeconds();
        const purpose = VerificationTokenPurpose.EMAIL_CONFIRMATION;
        const remaining =
            await this.verificationTokens.cooldownRemainingSeconds(
                user.id,
                purpose,
                cooldownSeconds,
            );

        if (remaining > 0) {
            // Asking again during the cooldown is not an error: the client is
            // told how much of it is left and counts that down.
            return { retryAfterSeconds: remaining };
        }

        const token = await this.verificationTokens.issue(
            user.id,
            purpose,
            this.config.get('EMAIL_CONFIRMATION_TTL_SECONDS', { infer: true }),
        );

        await this.mailer.sendEmailConfirmation(user.email, token);

        return { retryAfterSeconds: cooldownSeconds };
    }

    private issue(user: User): Promise<Session> {
        return this.sessions.issue({ id: user.id, email: user.email });
    }

    private resendCooldownSeconds(): number {
        return this.config.get('EMAIL_RESEND_COOLDOWN_SECONDS', {
            infer: true,
        });
    }
}
