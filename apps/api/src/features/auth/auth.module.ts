import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';

import type { Env } from '../../config/env';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { AuthMailerService } from './auth-mailer.service';
import { GoogleStrategy } from './google.strategy';
import { JwtStrategy } from './jwt.strategy';
import { PasswordHasherService } from './password-hasher.service';
import { SessionService } from './session.service';
import { VerificationTokenService } from './verification-token.service';

@Module({
    imports: [
        PassportModule,
        JwtModule.registerAsync({
            inject: [ConfigService],
            useFactory: (config: ConfigService<Env, true>) => ({
                secret: config.get('JWT_ACCESS_SECRET', { infer: true }),
            }),
        }),
    ],
    controllers: [AuthController],
    providers: [
        AuthMailerService,
        AuthService,
        GoogleStrategy,
        JwtStrategy,
        PasswordHasherService,
        SessionService,
        VerificationTokenService,
    ],
})
export class AuthModule {}
