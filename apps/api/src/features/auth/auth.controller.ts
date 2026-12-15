import type { User } from '@coorpus/prisma-client';
import type {
    Account,
    EmailConfirmationResponse,
    EmailDelivery,
    PasswordResetResultResponse,
    PasswordResetTicketResponse,
    Session,
} from '@coorpus/rest-contract';
import {
    Body,
    Controller,
    Get,
    HttpCode,
    HttpStatus,
    Param,
    Post,
    Put,
    Req,
    Res,
    UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuthGuard } from '@nestjs/passport';
import { ApiBearerAuth, ApiExcludeEndpoint, ApiTags } from '@nestjs/swagger';
import { seconds, Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { ZodResponse } from 'nestjs-zod';

import type { Env } from '../../config/env';
import {
    AccountResponseDto,
    CredentialsDto,
    EmailConfirmationDto,
    EmailConfirmationResponseDto,
    EmailDeliveryResponseDto,
    EmailDto,
    PasswordChangeDto,
    PasswordResetDto,
    PasswordResetResultResponseDto,
    PasswordResetTicketResponseDto,
    PasswordSetDto,
    RefreshTokenDto,
    SessionResponseDto,
} from './auth.dto';
import { AuthService, type GoogleIdentity } from './auth.service';
import { CurrentUser } from './current-user.decorator';
import { GOOGLE_STRATEGY } from './google.strategy';
import { JwtAuthGuard } from './jwt-auth.guard';

/** Web route that reads the session out of the redirect's URL fragment. */
const GOOGLE_CLIENT_PATH = '/google-sign-in';

const LOG_IN_CLIENT_PATH = '/login';

/** Credential and token guesses are capped well below the global limit. */
const GUESS_THROTTLE = { default: { limit: 5, ttl: seconds(60) } };

@ApiTags('auth')
@Controller('auth')
export class AuthController {
    public constructor(
        private readonly auth: AuthService,
        private readonly config: ConfigService<Env, true>,
    ) {}

    @Post('sign-up')
    @Throttle(GUESS_THROTTLE)
    @ZodResponse({
        status: 201,
        description: 'The account was created and a confirmation link sent.',
        type: EmailDeliveryResponseDto,
    })
    public signUp(@Body() body: CredentialsDto): Promise<EmailDelivery> {
        return this.auth.signUp(body);
    }

    @Post('log-in')
    @HttpCode(HttpStatus.OK)
    @Throttle(GUESS_THROTTLE)
    @ZodResponse({
        status: 200,
        description: 'A new session.',
        type: SessionResponseDto,
    })
    public logIn(@Body() body: CredentialsDto): Promise<Session> {
        return this.auth.logIn(body);
    }

    @Post('refresh')
    @HttpCode(HttpStatus.OK)
    @ZodResponse({
        status: 200,
        description: 'A new session; the presented refresh token is revoked.',
        type: SessionResponseDto,
    })
    public refresh(@Body() body: RefreshTokenDto): Promise<Session> {
        return this.auth.refresh(body.refreshToken);
    }

    @Post('log-out')
    @HttpCode(HttpStatus.NO_CONTENT)
    public logOut(@Body() body: RefreshTokenDto): Promise<void> {
        return this.auth.logOut(body.refreshToken);
    }

    @Get('me')
    @UseGuards(JwtAuthGuard)
    @ApiBearerAuth()
    @ZodResponse({
        status: 200,
        description: 'The user the access token belongs to.',
        type: AccountResponseDto,
    })
    public me(@CurrentUser() user: User): Account {
        return {
            id: user.id,
            email: user.email,
            emailConfirmed: user.emailConfirmedAt !== null,
            hasPassword: user.passwordHash !== null,
            googleLinked: user.googleId !== null,
        };
    }

    @Post('email-confirmations')
    @HttpCode(HttpStatus.OK)
    @Throttle(GUESS_THROTTLE)
    @ZodResponse({
        status: 200,
        description: 'What following the confirmation link led to.',
        type: EmailConfirmationResponseDto,
    })
    public async confirmEmail(
        @Body() body: EmailConfirmationDto,
    ): Promise<EmailConfirmationResponse> {
        return { result: await this.auth.confirmEmail(body.token) };
    }

    @Post('email-confirmations/resend')
    @HttpCode(HttpStatus.OK)
    @Throttle(GUESS_THROTTLE)
    @ZodResponse({
        status: 200,
        description: 'A confirmation link was sent, if one was still needed.',
        type: EmailDeliveryResponseDto,
    })
    public resendEmailConfirmation(
        @Body() body: EmailDto,
    ): Promise<EmailDelivery> {
        return this.auth.resendEmailConfirmation(body);
    }

    @Post('password-resets')
    @HttpCode(HttpStatus.OK)
    @Throttle(GUESS_THROTTLE)
    @ZodResponse({
        status: 200,
        description: 'A reset link was sent, if the address has an account.',
        type: EmailDeliveryResponseDto,
    })
    public requestPasswordReset(
        @Body() body: EmailDto,
    ): Promise<EmailDelivery> {
        return this.auth.requestPasswordReset(body);
    }

    @Get('password-resets/:token')
    @Throttle(GUESS_THROTTLE)
    @ZodResponse({
        status: 200,
        description: 'Whether the reset link still works, and whose it is.',
        type: PasswordResetTicketResponseDto,
    })
    public async inspectPasswordReset(
        @Param('token') token: string,
    ): Promise<PasswordResetTicketResponse> {
        return { result: await this.auth.inspectPasswordReset(token) };
    }

    @Post('password-resets/:token')
    @HttpCode(HttpStatus.OK)
    @Throttle(GUESS_THROTTLE)
    @ZodResponse({
        status: 200,
        description: 'The password was set, or the link had expired.',
        type: PasswordResetResultResponseDto,
    })
    public async completePasswordReset(
        @Param('token') token: string,
        @Body() body: PasswordResetDto,
    ): Promise<PasswordResetResultResponse> {
        return {
            result: await this.auth.completePasswordReset(token, body.password),
        };
    }

    @Post('password')
    @HttpCode(HttpStatus.NO_CONTENT)
    @UseGuards(JwtAuthGuard)
    @ApiBearerAuth()
    @Throttle(GUESS_THROTTLE)
    public setPassword(
        @CurrentUser() user: User,
        @Body() body: PasswordSetDto,
    ): Promise<void> {
        return this.auth.setPassword(user, body);
    }

    @Put('password')
    @UseGuards(JwtAuthGuard)
    @ApiBearerAuth()
    @Throttle(GUESS_THROTTLE)
    @ZodResponse({
        status: 200,
        description:
            'The password was changed; every other session has ended and ' +
            'this one is replaced.',
        type: SessionResponseDto,
    })
    public changePassword(
        @CurrentUser() user: User,
        @Body() body: PasswordChangeDto,
    ): Promise<Session> {
        return this.auth.changePassword(user, body);
    }

    /** Sends the browser to Google's consent screen. */
    @Get('google')
    @ApiExcludeEndpoint()
    @UseGuards(AuthGuard(GOOGLE_STRATEGY))
    public startGoogleSignIn(): void {
        // The guard redirects; this body is never reached.
    }

    /**
     * Where Google sends the browser back. The session travels in the URL
     * fragment, which browsers never put in a request, so it stays out of
     * server logs on the way to the client.
     */
    @Get('google/callback')
    @ApiExcludeEndpoint()
    @UseGuards(AuthGuard(GOOGLE_STRATEGY))
    public async completeGoogleSignIn(
        @Req() request: Request,
        @Res() response: Response,
    ): Promise<void> {
        const identity = request.user as GoogleIdentity;

        try {
            const { session, passwordRemoved } =
                await this.auth.logInWithGoogle(identity);

            response.redirect(
                this.clientUrl(GOOGLE_CLIENT_PATH, {
                    accessToken: session.accessToken,
                    accessTokenExpiresInSeconds: String(
                        session.accessTokenExpiresInSeconds,
                    ),
                    refreshToken: session.refreshToken,
                    passwordRemoved: String(passwordRemoved),
                }),
            );
        } catch (error: unknown) {
            const message =
                error instanceof Error
                    ? error.message
                    : 'Google sign-in failed';

            response.redirect(
                this.clientUrl(LOG_IN_CLIENT_PATH, { error: message }),
            );
        }
    }

    private clientUrl(path: string, fragment: Record<string, string>): string {
        const url = new URL(
            path,
            this.config.get('WEB_ORIGIN', { infer: true }),
        );

        url.hash = new URLSearchParams(fragment).toString();

        return url.toString();
    }
}
