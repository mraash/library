import { describe, expect, it } from 'vitest';

import { validateEnv } from '../src/config/env';

const REQUIRED = {
    DATABASE_URL: 'postgresql://user:password@localhost:5432/db',
    WEB_ORIGIN: 'http://localhost:5173',
    JWT_ACCESS_SECRET: 'a-secret-that-is-at-least-32-characters-long',
    MAIL_HOST: 'localhost',
    MAIL_PORT: '1025',
    MAIL_FROM: 'Library <no-reply@localhost>',
    GOOGLE_CLIENT_ID: 'client',
    GOOGLE_CLIENT_SECRET: 'secret',
    GOOGLE_CALLBACK_URL: 'http://localhost:3000/auth/google/callback',
};

const MOCK_ENDPOINTS = {
    GOOGLE_AUTHORIZATION_URL: 'http://localhost:8090/google/authorize',
    GOOGLE_TOKEN_URL: 'http://localhost:8090/google/token',
    GOOGLE_USER_PROFILE_URL: 'http://localhost:8090/google/userinfo',
};

describe('API environment', () => {
    it("leaves Google's own endpoints when none is replaced", () => {
        const env = validateEnv(REQUIRED);

        expect(env.GOOGLE_AUTHORIZATION_URL).toBeUndefined();
        expect(env.GOOGLE_TOKEN_URL).toBeUndefined();
        expect(env.GOOGLE_USER_PROFILE_URL).toBeUndefined();
    });

    it('accepts all three Google endpoints replaced', () => {
        const env = validateEnv({ ...REQUIRED, ...MOCK_ENDPOINTS });

        expect(env.GOOGLE_TOKEN_URL).toBe(MOCK_ENDPOINTS.GOOGLE_TOKEN_URL);
    });

    it('trusts no proxy unless told how many there are', () => {
        const env = validateEnv(REQUIRED);

        expect(env.TRUST_PROXY_HOPS).toBe(0);
    });

    it('reads the number of trusted proxies', () => {
        const env = validateEnv({ ...REQUIRED, TRUST_PROXY_HOPS: '1' });

        expect(env.TRUST_PROXY_HOPS).toBe(1);
    });

    it('refuses a negative number of trusted proxies', () => {
        expect(() =>
            validateEnv({ ...REQUIRED, TRUST_PROXY_HOPS: '-1' }),
        ).toThrow(/TRUST_PROXY_HOPS/);
    });

    it('refuses only some of the Google endpoints replaced', () => {
        expect(() =>
            validateEnv({
                ...REQUIRED,
                GOOGLE_AUTHORIZATION_URL:
                    MOCK_ENDPOINTS.GOOGLE_AUTHORIZATION_URL,
            }),
        ).toThrow(/or none/);
    });
});
