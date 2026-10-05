import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import type { Env } from '../../config/env';
import { MailService } from '../../mail/mail.service';

/** Builds the two emails authentication sends. */
@Injectable()
export class AuthMailerService {
    public constructor(
        private readonly mail: MailService,
        private readonly config: ConfigService<Env, true>,
    ) {}

    public sendEmailConfirmation(email: string, token: string): Promise<void> {
        const link = this.link('/confirm-email', token);

        return this.mail.send({
            to: email,
            subject: 'Confirm your Library email address',
            text: `Confirm your email address:\n${link}\n`,
        });
    }

    public sendPasswordReset(email: string, token: string): Promise<void> {
        const link = this.link('/reset-password/new', token);

        return this.mail.send({
            to: email,
            subject: 'Reset your Library password',
            text: `Set a new password:\n${link}\n`,
        });
    }

    private link(path: string, token: string): string {
        const url = new URL(
            path,
            this.config.get('WEB_ORIGIN', { infer: true }),
        );

        url.searchParams.set('token', token);

        return url.toString();
    }
}
