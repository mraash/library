import { Injectable } from '@nestjs/common';
import { hash, verify } from '@node-rs/argon2';

@Injectable()
export class PasswordHasherService {
    public hash(password: string): Promise<string> {
        return hash(password);
    }

    public async matches(
        password: string,
        passwordHash: string,
    ): Promise<boolean> {
        try {
            return await verify(passwordHash, password);
        } catch {
            // A hash this build cannot read is treated as a failed attempt.
            return false;
        }
    }
}
