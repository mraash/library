import { Trans, useLingui } from '@lingui/react/macro';
import * as AlertDialog from '@radix-ui/react-alert-dialog';
import * as Toast from '@radix-ui/react-toast';
import { type CSSProperties, type ReactElement, useState } from 'react';

import { classNames } from '../../lib/class-names';
import { Button } from '../../ui/Button';
import { Icon } from '../../ui/Icon';
import overlayStyles from '../../ui/Overlay.module.css';
import {
    type Alert,
    type Notification,
    notificationStore,
    useNotifications,
} from './notification.store';
import styles from './NotificationHost.module.css';

/** How long a notification stays while the pointer and focus are elsewhere. */
const NOTIFICATION_DURATION_MS = 5000;

/** The countdown ring around the close button, in SVG user units. */
const RING_SIZE = 28;
const RING_STROKE = 2;
const RING_RADIUS = (RING_SIZE - RING_STROKE) / 2;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

const CLOSE_ICON_SIZE = 14;

/**
 * Draws every notification and alert. Mounted once, around the whole app, so
 * messages look the same wherever they come from.
 */
export function NotificationHost(): ReactElement {
    const { t } = useLingui();
    const { notifications, alerts } = useNotifications();
    const currentAlert = alerts[0];

    return (
        <Toast.Provider
            duration={NOTIFICATION_DURATION_MS}
            swipeDirection="right"
            label={t({
                id: 'notifications.label',
                message: 'Notification',
            })}
        >
            {notifications.map((notification) => (
                <NotificationToast
                    key={notification.id}
                    notification={notification}
                />
            ))}
            <Toast.Viewport
                className={styles.viewport}
                label={t({
                    id: 'notifications.viewportLabel',
                    message: 'Notifications',
                })}
            />
            {currentAlert === undefined ? null : (
                <AlertOverlay key={currentAlert.id} alert={currentAlert} />
            )}
        </Toast.Provider>
    );
}

function NotificationToast({
    notification,
}: {
    readonly notification: Notification;
}): ReactElement {
    const { t } = useLingui();
    // Radix stops the timer while the pointer or focus is on the
    // notification, or the window is in the background; the ring follows it.
    const [paused, setPaused] = useState(false);
    const ringStyle = {
        '--ring-duration': `${String(NOTIFICATION_DURATION_MS)}ms`,
        '--ring-circumference': String(RING_CIRCUMFERENCE),
    } as CSSProperties;

    return (
        <Toast.Root
            className={styles.notification}
            defaultOpen
            onPause={() => {
                setPaused(true);
            }}
            onResume={() => {
                setPaused(false);
            }}
            onOpenChange={(open) => {
                if (!open) {
                    notificationStore.dismissNotification(notification.id);
                }
            }}
        >
            <Toast.Description className={styles.message}>
                {notification.message}
            </Toast.Description>
            <span className={styles.closeWithCountdown}>
                <svg
                    className={classNames(
                        styles.countdown,
                        paused && styles.countdownPaused,
                    )}
                    style={ringStyle}
                    viewBox={`0 0 ${String(RING_SIZE)} ${String(RING_SIZE)}`}
                    aria-hidden
                >
                    <circle
                        className={styles.countdownRing}
                        cx={RING_SIZE / 2}
                        cy={RING_SIZE / 2}
                        r={RING_RADIUS}
                        strokeWidth={RING_STROKE}
                        strokeDasharray={RING_CIRCUMFERENCE}
                    />
                </svg>
                <Toast.Close
                    className={styles.closeButton}
                    aria-label={t({ id: 'common.close', message: 'Close' })}
                >
                    <Icon name="close" size={CLOSE_ICON_SIZE} />
                </Toast.Close>
            </span>
        </Toast.Root>
    );
}

function AlertOverlay({ alert }: { readonly alert: Alert }): ReactElement {
    return (
        <AlertDialog.Root open>
            <AlertDialog.Portal>
                <AlertDialog.Overlay className={overlayStyles.scrim} />
                <AlertDialog.Content
                    className={classNames(
                        overlayStyles.dialog,
                        overlayStyles.dialogNarrow,
                    )}
                    aria-describedby={undefined}
                    onEscapeKeyDown={(event) => {
                        // Only the button closes an alert.
                        event.preventDefault();
                    }}
                >
                    <AlertDialog.Title className={styles.alertMessage}>
                        {alert.message}
                    </AlertDialog.Title>
                    <div className={overlayStyles.dialogFooter}>
                        <AlertDialog.Action asChild>
                            <Button
                                onClick={() => {
                                    notificationStore.closeAlert(alert.id);
                                }}
                            >
                                <Trans id="common.ok">OK</Trans>
                            </Button>
                        </AlertDialog.Action>
                    </div>
                </AlertDialog.Content>
            </AlertDialog.Portal>
        </AlertDialog.Root>
    );
}
