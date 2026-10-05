import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createTransport, type Transporter } from 'nodemailer';

import type { Env } from '../config/env';

export interface Mail {
    readonly to: string;
    readonly subject: string;
    /** Plain text body; the only format this project sends. */
    readonly text: string;
}

/**
 * Sends mail over SMTP: Mailpit locally, a provider such as Resend in
 * production. Only the connection details differ between the two.
 */
@Injectable()
export class MailService {
    private readonly logger = new Logger(MailService.name);

    private readonly transporter: Transporter;

    private readonly from: string;

    public constructor(config: ConfigService<Env, true>) {
        const user = config.get('MAIL_USER', { infer: true });
        const password = config.get('MAIL_PASSWORD', { infer: true });

        this.from = config.get('MAIL_FROM', { infer: true });
        this.transporter = createTransport({
            host: config.get('MAIL_HOST', { infer: true }),
            port: config.get('MAIL_PORT', { infer: true }),
            secure: config.get('MAIL_SECURE', { infer: true }),
            ...(user === '' ? {} : { auth: { user, pass: password } }),
        });
    }

    public async send(mail: Mail): Promise<void> {
        await this.transporter.sendMail({
            from: this.from,
            to: mail.to,
            subject: mail.subject,
            text: mail.text,
        });

        this.logger.log(`Sent "${mail.subject}" to ${mail.to}`);
    }
}
