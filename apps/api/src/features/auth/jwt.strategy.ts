import type { User } from '@coorpus/prisma-client';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';

import type { Env } from '../../config/env';
import { AuthService } from './auth.service';
import type { AccessTokenPayload } from './session.service';

export const JWT_STRATEGY = 'jwt';

/**
 * Turns a bearer access token into the user it belongs to. The user is read on
 * every request, so a deleted account loses access without waiting for its
 * access token to expire.
 */
@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, JWT_STRATEGY) {
    public constructor(
        config: ConfigService<Env, true>,
        private readonly auth: AuthService,
    ) {
        super({
            jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
            secretOrKey: config.get('JWT_ACCESS_SECRET', { infer: true }),
            ignoreExpiration: false,
        });
    }

    public async validate(payload: AccessTokenPayload): Promise<User> {
        const user = await this.auth.findById(payload.sub);

        if (user === null) {
            throw new UnauthorizedException('Account no longer exists');
        }

        return user;
    }
}
