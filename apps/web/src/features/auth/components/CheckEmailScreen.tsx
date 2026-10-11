import { Trans } from '@lingui/react/macro';
import { Link } from '@tanstack/react-router';
import type { ReactElement, ReactNode } from 'react';

import { Icon } from '../../../ui/Icon';
import linkStyles from '../../../ui/TextLink.module.css';
import { AuthHeading, AuthPanel, AuthScreen, AuthText } from './AuthScreen';
import styles from './AuthScreen.module.css';
import { ResendEmailButton } from './ResendEmailButton';

interface CheckEmailScreenProps {
    readonly description: ReactNode;
    readonly initialCooldownSeconds: number;
    readonly onResend: () => Promise<number>;
}

/** Screens a-03 and a-07, which differ only in the line above the button. */
export function CheckEmailScreen({
    description,
    initialCooldownSeconds,
    onResend,
}: CheckEmailScreenProps): ReactElement {
    return (
        <AuthScreen>
            <AuthPanel centered>
                <Icon name="mail" size={32} className={styles.mailMark} />
                <AuthHeading>
                    <Trans id="auth.checkEmail.title">Check your email</Trans>
                </AuthHeading>
                <AuthText>{description}</AuthText>
                <ResendEmailButton
                    initialCooldownSeconds={initialCooldownSeconds}
                    onResend={onResend}
                />
                <Link to="/login" className={linkStyles.link}>
                    <Trans id="auth.backToLogIn">Back to log in</Trans>
                </Link>
            </AuthPanel>
        </AuthScreen>
    );
}
