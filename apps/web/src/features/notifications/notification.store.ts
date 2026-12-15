import { useSyncExternalStore } from 'react';

/** A message in the corner that leaves by itself and blocks nothing. */
export interface Notification {
    readonly id: number;
    readonly message: string;
}

/** A message over the page that stays until the user acknowledges it. */
export interface Alert {
    readonly id: number;
    readonly message: string;
}

export interface NotificationSnapshot {
    readonly notifications: readonly Notification[];
    /** Waiting alerts; only the first one is shown. */
    readonly alerts: readonly Alert[];
}

/**
 * Holds what is on screen, so any code, React or not, can show a message by
 * passing its text. NotificationHost draws it, always in the same design.
 */
class NotificationStore {
    private snapshot: NotificationSnapshot = { notifications: [], alerts: [] };

    private readonly listeners = new Set<() => void>();

    /** Settles the promise showAlert returned, once its alert is closed. */
    private readonly alertResolvers = new Map<number, () => void>();

    private nextId = 1;

    public readonly subscribe = (listener: () => void): (() => void) => {
        this.listeners.add(listener);

        return () => {
            this.listeners.delete(listener);
        };
    };

    public readonly getSnapshot = (): NotificationSnapshot => this.snapshot;

    public notify(message: string): void {
        this.publish({
            ...this.snapshot,
            notifications: [
                ...this.snapshot.notifications,
                { id: this.takeId(), message },
            ],
        });
    }

    public alert(message: string): Promise<void> {
        const id = this.takeId();

        return new Promise<void>((resolve) => {
            this.alertResolvers.set(id, resolve);
            this.publish({
                ...this.snapshot,
                alerts: [...this.snapshot.alerts, { id, message }],
            });
        });
    }

    public dismissNotification(id: number): void {
        this.publish({
            ...this.snapshot,
            notifications: this.snapshot.notifications.filter(
                (notification) => notification.id !== id,
            ),
        });
    }

    public closeAlert(id: number): void {
        this.publish({
            ...this.snapshot,
            alerts: this.snapshot.alerts.filter((alert) => alert.id !== id),
        });

        const resolve = this.alertResolvers.get(id);

        this.alertResolvers.delete(id);
        resolve?.();
    }

    private takeId(): number {
        const id = this.nextId;

        this.nextId += 1;

        return id;
    }

    private publish(snapshot: NotificationSnapshot): void {
        this.snapshot = snapshot;

        for (const listener of this.listeners) {
            listener();
        }
    }
}

export const notificationStore = new NotificationStore();

/**
 * Shows a message in the bottom right corner. It does not block the page and
 * leaves by itself after a few seconds, unless the pointer or focus is on it.
 */
export function showNotification(message: string): void {
    notificationStore.notify(message);
}

/**
 * Shows a message over the page, which cannot be used or scrolled until the
 * user presses its button. Alerts shown while one is open wait their turn.
 * The promise settles once the alert is closed.
 */
export function showAlert(message: string): Promise<void> {
    return notificationStore.alert(message);
}

export function useNotifications(): NotificationSnapshot {
    return useSyncExternalStore(
        notificationStore.subscribe,
        notificationStore.getSnapshot,
    );
}
