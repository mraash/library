const STORAGE_KEY = 'coorpus.refresh-token';

/**
 * The refresh token outlives a reload, so it is kept in localStorage. Every
 * access is guarded: storage throws in a browser that blocks site data.
 */
export function readStoredRefreshToken(): string | null {
    try {
        return localStorage.getItem(STORAGE_KEY);
    } catch {
        return null;
    }
}

export function storeRefreshToken(refreshToken: string): void {
    try {
        localStorage.setItem(STORAGE_KEY, refreshToken);
    } catch {
        // Without storage the session simply ends with the tab.
    }
}

export function clearStoredRefreshToken(): void {
    try {
        localStorage.removeItem(STORAGE_KEY);
    } catch {
        // Nothing was stored in the first place.
    }
}
