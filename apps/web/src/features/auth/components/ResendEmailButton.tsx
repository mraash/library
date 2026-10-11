import { useLingui } from '@lingui/react/macro';
import { type ReactElement, useEffect, useState } from 'react';

import { Button } from '../../../ui/Button';

interface ResendEmailButtonProps {
    readonly initialCooldownSeconds: number;
    readonly onResend: () => Promise<number>;
}

const SECONDS_PER_MINUTE = 60;

/**
 * "Resend email · 0:58": disabled while the countdown runs, as in the design.
 * The next cooldown comes from the API's answer, not from a copy of the rule.
 */
export function ResendEmailButton({
    initialCooldownSeconds,
    onResend,
}: ResendEmailButtonProps): ReactElement {
    const [remainingSeconds, setRemainingSeconds] = useState(
        initialCooldownSeconds,
    );
    const [sending, setSending] = useState(false);
    const { t } = useLingui();

    useEffect(() => {
        if (remainingSeconds <= 0) {
            return;
        }

        const timer = setTimeout(() => {
            setRemainingSeconds((current) => current - 1);
        }, 1000);

        return () => {
            clearTimeout(timer);
        };
    }, [remainingSeconds]);

    const counting = remainingSeconds > 0;

    return (
        <Button
            variant="secondary"
            fullWidth
            numeric
            disabled={counting || sending}
            onClick={() => {
                setSending(true);

                void onResend()
                    .then((cooldownSeconds) => {
                        setRemainingSeconds(cooldownSeconds);
                    })
                    .finally(() => {
                        setSending(false);
                    });
            }}
        >
            {counting
                ? t({
                      id: 'auth.resendEmailCountdown',
                      message: `Resend email · ${formatCountdown(remainingSeconds)}`,
                  })
                : t({ id: 'auth.resendEmail', message: 'Resend email' })}
        </Button>
    );
}

function formatCountdown(totalSeconds: number): string {
    const minutes = Math.floor(totalSeconds / SECONDS_PER_MINUTE);
    const seconds = totalSeconds % SECONDS_PER_MINUTE;

    return `${String(minutes)}:${String(seconds).padStart(2, '0')}`;
}
