import { describe, expect, it } from 'vitest';

import {
    notificationStore,
    showAlert,
    showNotification,
} from '../src/features/notifications/notification.store';

describe('notification store', () => {
    it('keeps notifications in the order they were shown until dismissed', () => {
        showNotification('First');
        showNotification('Second');

        const shown = notificationStore.getSnapshot().notifications;

        expect(shown.map((notification) => notification.message)).toEqual([
            'First',
            'Second',
        ]);

        for (const notification of shown) {
            notificationStore.dismissNotification(notification.id);
        }

        expect(notificationStore.getSnapshot().notifications).toEqual([]);
    });

    it('queues alerts and settles each promise once its alert is closed', async () => {
        const closed: string[] = [];
        const first = showAlert('First').then(() => {
            closed.push('First');
        });
        const second = showAlert('Second').then(() => {
            closed.push('Second');
        });

        const [firstAlert, secondAlert] =
            notificationStore.getSnapshot().alerts;

        expect(firstAlert?.message).toBe('First');
        expect(secondAlert?.message).toBe('Second');

        notificationStore.closeAlert(firstAlert?.id ?? -1);
        await first;

        expect(closed).toEqual(['First']);
        expect(
            notificationStore
                .getSnapshot()
                .alerts.map((alert) => alert.message),
        ).toEqual(['Second']);

        notificationStore.closeAlert(secondAlert?.id ?? -1);
        await second;

        expect(closed).toEqual(['First', 'Second']);
        expect(notificationStore.getSnapshot().alerts).toEqual([]);
    });

    it('tells subscribers about every change', () => {
        let calls = 0;
        const unsubscribe = notificationStore.subscribe(() => {
            calls += 1;
        });

        showNotification('Hello');
        const [notification] = notificationStore.getSnapshot().notifications;

        notificationStore.dismissNotification(notification?.id ?? -1);
        unsubscribe();
        showNotification('Unheard');

        expect(calls).toBe(2);
    });
});
