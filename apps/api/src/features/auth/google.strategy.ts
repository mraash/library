import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import {
    type Profile,
    Strategy,
    type VerifyCallback,
} from 'passport-google-oauth20';

import type { Env } from '../../config/env';
import type { GoogleIdentity } from './auth.service';

export const GOOGLE_STRATEGY = 'google';

@Injectable()
export class GoogleStrategy extends PassportStrategy(
    Strategy,
    GOOGLE_STRATEGY,
) {
    public constructor(config: ConfigService<Env, true>) {
        // Undefined endpoints leave the strategy on Google's own.
        super({
            clientID: config.get('GOOGLE_CLIENT_ID', { infer: true }),
            clientSecret: config.get('GOOGLE_CLIENT_SECRET', { infer: true }),
            callbackURL: config.get('GOOGLE_CALLBACK_URL', { infer: true }),
            authorizationURL: config.get('GOOGLE_AUTHORIZATION_URL', {
                infer: true,
            }),
            tokenURL: config.get('GOOGLE_TOKEN_URL', { infer: true }),
            userProfileURL: config.get('GOOGLE_USER_PROFILE_URL', {
                infer: true,
            }),
            scope: ['email', 'profile'],
        });

        // The profile request carries the access token in an Authorization
        // header instead of the URL, where it would end up in request logs.
        // Google accepts both; the local mock server only the header.
        this._oauth2.useAuthorizationHeaderforGET(true);
    }

    public validate(
        _accessToken: string,
        _refreshToken: string,
        profile: Profile,
        done: VerifyCallback,
    ): void {
        const email = profile._json.email ?? profile.emails?.[0]?.value;

        if (email === undefined) {
            done(new Error('Google returned no email address'));

            return;
        }

        const identity: GoogleIdentity = {
            googleId: profile.id,
            email: email.toLowerCase(),
            emailVerified: profile._json.email_verified === true,
        };

        done(null, identity);
    }
}
