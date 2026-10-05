import '@tanstack/react-router';

declare module '@tanstack/react-router' {
    /**
     * What one screen hands to the next without putting it in the URL: the
     * address an email was sent to, and how long before another may be asked
     * for.
     */
    interface HistoryState {
        readonly email?: string;
        readonly retryAfterSeconds?: number;
    }
}
