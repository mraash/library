import { createHash, randomBytes } from 'node:crypto';

const TOKEN_BYTES = 32;

/**
 * A token that only its holder can present. Tokens are stored hashed, so a
 * leaked database cannot be used to confirm an address or reset a password.
 */
export function createSecretToken(): string {
    return randomBytes(TOKEN_BYTES).toString('base64url');
}

export function hashSecretToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
}
