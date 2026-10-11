import type { Session } from '@coorpus/rest-contract';
import { t } from '@lingui/core/macro';
import { useSyncExternalStore } from 'react';

import { ApiError } from '../../lib/api';
import { logOut, refreshSession } from './auth.api';
import {
    clearStoredRefreshToken,
    readStoredRefreshToken,
    storeRefreshToken,
} from './refresh-token.storage';

const UNAUTHORIZED = 401;

export type SessionStatus = 'restoring' | 'authenticated' | 'anonymous';

export interface SessionSnapshot {
    readonly status: SessionStatus;
    readonly session: Session | null;
}

/**
 * The one place that knows whether someone is signed in. The access token is
 * kept in memory only; the refresh token is persisted, so a reload restores
 * the session by exchanging it for a new one.
 */
class SessionStore {
    private snapshot: SessionSnapshot = { status: 'restoring', session: null };

    private readonly listeners = new Set<() => void>();

    private restoring: Promise<void> | null = null;

    private refreshing: Promise<Session | null> | null = null;

    public readonly subscribe = (listener: () => void): (() => void) => {
        this.listeners.add(listener);

        return () => {
            this.listeners.delete(listener);
        };
    };

    public readonly getSnapshot = (): SessionSnapshot => this.snapshot;

    /** Runs once; later calls wait for the first one. */
    public restore(): Promise<void> {
        this.restoring ??= this.restoreOnce();

        return this.restoring;
    }

    public adopt(session: Session): void {
        storeRefreshToken(session.refreshToken);
        this.publish({ status: 'authenticated', session });
    }

    public async logOut(): Promise<void> {
        const refreshToken = this.snapshot.session?.refreshToken;

        this.forget();

        if (refreshToken === undefined) {
            return;
        }

        try {
            await logOut(refreshToken);
        } catch {
            // The client is signed out either way.
        }
    }

    /**
     * Runs a request with the current access token, retrying once with a fresh
     * one when the token turns out to have expired.
     */
    public async authorizedRequest<T>(
        run: (accessToken: string) => Promise<T>,
    ): Promise<T> {
        const current = this.snapshot.session;

        if (current === null) {
            throw new ApiError(
                UNAUTHORIZED,
                t({ id: 'auth.notSignedIn', message: 'Not signed in' }),
            );
        }

        try {
            return await run(current.accessToken);
        } catch (error: unknown) {
            if (!(error instanceof ApiError) || error.status !== UNAUTHORIZED) {
                throw error;
            }

            const refreshed = await this.refresh();

            if (refreshed === null) {
                throw error;
            }

            return run(refreshed.accessToken);
        }
    }

    private async restoreOnce(): Promise<void> {
        const refreshToken = readStoredRefreshToken();

        if (refreshToken === null) {
            this.publish({ status: 'anonymous', session: null });

            return;
        }

        try {
            this.adopt(await refreshSession(refreshToken));
        } catch {
            this.forget();
        }
    }

    private refresh(): Promise<Session | null> {
        this.refreshing ??= this.refreshOnce().finally(() => {
            this.refreshing = null;
        });

        return this.refreshing;
    }

    private async refreshOnce(): Promise<Session | null> {
        const refreshToken = this.snapshot.session?.refreshToken;

        if (refreshToken === undefined) {
            return null;
        }

        try {
            const session = await refreshSession(refreshToken);

            this.adopt(session);

            return session;
        } catch {
            this.forget();

            return null;
        }
    }

    private forget(): void {
        clearStoredRefreshToken();
        this.publish({ status: 'anonymous', session: null });
    }

    private publish(snapshot: SessionSnapshot): void {
        this.snapshot = snapshot;

        for (const listener of this.listeners) {
            listener();
        }
    }
}

export const sessionStore = new SessionStore();

export function useSession(): SessionSnapshot {
    return useSyncExternalStore(
        sessionStore.subscribe,
        sessionStore.getSnapshot,
    );
}
